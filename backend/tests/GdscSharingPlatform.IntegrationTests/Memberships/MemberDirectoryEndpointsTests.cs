using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GdscSharingPlatform.Application.Common.Interfaces;
using GdscSharingPlatform.Application.Common.Security;
using GdscSharingPlatform.Application.Features.Memberships.Models;
using GdscSharingPlatform.Domain.Departments;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Domain.Memberships;
using GdscSharingPlatform.Infrastructure.Identity;
using GdscSharingPlatform.Infrastructure.Persistence;
using GdscSharingPlatform.IntegrationTests.Support;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace GdscSharingPlatform.IntegrationTests.Memberships;

public sealed class MemberDirectoryEndpointsTests : IAsyncLifetime
{
    private const string DirectoryUrl = "/api/v1/member-directory";
    private readonly PostgresTestDatabase? _postgres = PostgresTestDatabase.FromEnvironment();
    private readonly WebApplicationFactory<Program> _factory;
    private HttpClient _client = null!;
    private Guid _aliceId;
    private Guid _baoId;
    private Guid _aliceLeadAssignmentId;

    public MemberDirectoryEndpointsTests()
    {
        var dbName = Guid.NewGuid().ToString();
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["SeedAdmin:Enabled"] = "false",
                ["SeedMember:Enabled"] = "false"
            }));
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
                services.AddDbContext<ApplicationDbContext>(options =>
                {
                    if (_postgres is null) options.UseInMemoryDatabase(dbName);
                    else options.UseNpgsql(_postgres.ConnectionString);
                });
            });
        });
    }

    public async Task InitializeAsync()
    {
        if (_postgres is not null) await _postgres.CreateAsync();
        _client = _factory.CreateClient();

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var alice = NewUser("Alice");
        var bao = NewUser("Bao");
        var inactive = NewUser("Inactive", UserStatus.Inactive);
        _aliceId = alice.Id;
        _baoId = bao.Id;

        var gen7 = new ClubGeneration(7);
        var gen8 = new ClubGeneration(8);
        gen7.Deactivate();
        var roles = await db.ClubRoles.ToDictionaryAsync(role => role.Code);
        var departments = await db.Departments.ToDictionaryAsync(department => department.Slug);
        var frontend = new Department { Name = "Frontend", Code = "FRONTEND", Slug = "frontend" };
        var backend = new Department { Name = "Backend", Code = "BACKEND", Slug = "backend" };
        var nontech = new Department { Name = "Nontech", Code = "NONTECH", Slug = "nontech" };

        var aliceGen7 = new ClubMembership(alice.Id, gen7.Id);
        var aliceGen8 = new ClubMembership(alice.Id, gen8.Id);
        var baoGen7 = new ClubMembership(bao.Id, gen7.Id);
        var baoGen8 = new ClubMembership(bao.Id, gen8.Id);
        var inactiveGen8 = new ClubMembership(inactive.Id, gen8.Id);
        db.AddRange(alice, bao, inactive, gen7, gen8, frontend, backend, nontech,
            aliceGen7, aliceGen8, baoGen7, baoGen8, inactiveGen8);

        Assign(db, aliceGen7, frontend, roles[SystemClubRoles.CoreTeam]);
        _aliceLeadAssignmentId = Assign(db, aliceGen8, departments["software"], roles[SystemClubRoles.Lead]).Id;
        Assign(db, aliceGen8, nontech, roles[SystemClubRoles.SubLead]);
        Assign(db, baoGen7, backend, roles[SystemClubRoles.CoreTeam]);
        Assign(db, baoGen8, departments["community"], roles[SystemClubRoles.Lead]);
        Assign(db, baoGen8, departments["ai"], roles[SystemClubRoles.CoreTeam]);
        Assign(db, inactiveGen8, departments["ai"], roles[SystemClubRoles.Lead]);
        await db.SaveChangesAsync();

        var token = scope.ServiceProvider.GetRequiredService<IJwtTokenGenerator>()
            .GenerateAccessToken(alice.Id, alice.Email!, alice.FullName, [RoleNames.Member], null, UserStatus.Active.ToString(), 1);
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.Token);
    }

    [Fact]
    public async Task GroupsUseActualGenerationAndDepartmentAndKeepOneMemberPerPageItem()
    {
        var grouped = await ReadPageAsync("?groupBy=GenerationRole");

        Assert.Equal(2, grouped.TotalCount);
        var alice = Assert.Single(grouped.Items, member => member.Id == _aliceId);
        var bao = Assert.Single(grouped.Items, member => member.Id == _baoId);
        Assert.Equal(new[] { 7, 8 }, alice.Memberships.Select(membership => membership.Generation.Number));
        Assert.Equal(new[] { 7, 8 }, bao.Memberships.Select(membership => membership.Generation.Number));

        var alicePositions = alice.Memberships.Single(membership => membership.Generation.Number == 8).Positions;
        var lead = Assert.Single(alicePositions, position => position.Role == MemberDirectoryRole.Lead);
        Assert.Equal("software", lead.Department.Slug);
        Assert.Equal("Ban Lead", lead.GroupDepartment.Name);
        var subLead = Assert.Single(alicePositions, position => position.Role == MemberDirectoryRole.SubLead);
        Assert.Equal("nontech", subLead.Department.Slug);
        Assert.Equal("lead", subLead.GroupDepartment.Slug);

        var memberGroup = Assert.Single(grouped.Groups, group =>
            group.Generation?.Number == 7 && group.Role == MemberDirectoryRole.Member);
        Assert.Equal(new[] { _aliceId, _baoId }, memberGroup.MemberIds);
        var leadGroup = Assert.Single(grouped.Groups, group =>
            group.Generation?.Number == 8 && group.Role == MemberDirectoryRole.Lead);
        Assert.Equal(new[] { _aliceId, _baoId }, leadGroup.MemberIds);
        var gen8Member = Assert.Single(grouped.Groups, group =>
            group.Generation?.Number == 8 && group.Role == MemberDirectoryRole.Member);
        Assert.Equal(_baoId, Assert.Single(gen8Member.MemberIds));

        var generationPage = await ReadPageAsync("?groupBy=Generation&page=2&pageSize=1");
        Assert.Equal(2, generationPage.TotalCount);
        Assert.Equal(_baoId, Assert.Single(generationPage.Items).Id);
        Assert.Equal(new[] { 7, 8 }, generationPage.Groups.Select(group => group.Generation!.Number));
        Assert.All(generationPage.Groups, group => Assert.Equal(_baoId, Assert.Single(group.MemberIds)));

        var roles = await ReadPageAsync("?groupBy=Role");
        var members = Assert.Single(roles.Groups, group => group.Role == MemberDirectoryRole.Member);
        Assert.Null(members.Generation);
        Assert.Equal(new[] { _aliceId, _baoId }, members.MemberIds);
    }

    [Fact]
    public async Task CombinedFiltersMustMatchSamePositionAndIgnoreEndedRoles()
    {
        Assert.Empty((await ReadPageAsync("?generation=7&role=Lead")).Items);
        Assert.Empty((await ReadPageAsync("?generation=8&role=Lead&department=ai")).Items);

        var community = await ReadPageAsync("?generation=8&role=Lead&department=community");
        var member = Assert.Single(community.Items);
        Assert.Equal(_baoId, member.Id);
        var position = Assert.Single(Assert.Single(member.Memberships).Positions);
        Assert.Equal("community", position.Department.Slug);
        Assert.Equal(MemberDirectoryRole.Lead, position.Role);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            (await db.RoleAssignments.SingleAsync(role => role.Id == _aliceLeadAssignmentId)).End();
            await db.SaveChangesAsync();
        }

        Assert.Empty((await ReadPageAsync("?generation=8&role=Lead&department=software")).Items);
        var members = await ReadPageAsync("?generation=8&role=Member&department=software");
        Assert.Equal(_aliceId, Assert.Single(members.Items).Id);
    }

    [Fact]
    public async Task DirectoryRequiresActiveMemberAndValidQuery()
    {
        using var anonymous = _factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync(DirectoryUrl)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.GetAsync(DirectoryUrl + "?pageSize=101")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.GetAsync(DirectoryUrl + "?generation=0")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.GetAsync(DirectoryUrl + "?groupBy=unknown")).StatusCode);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        (await db.Users.SingleAsync(user => user.Id == _aliceId)).Status = UserStatus.Banned;
        await db.SaveChangesAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.GetAsync(DirectoryUrl)).StatusCode);
    }

    public async Task DisposeAsync()
    {
        _client?.Dispose();
        await _factory.DisposeAsync();
        if (_postgres is not null) await _postgres.DropAsync();
    }

    private async Task<MemberDirectoryPage> ReadPageAsync(string query)
    {
        var response = await _client.GetAsync(DirectoryUrl + query);
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.IsSuccessStatusCode, $"{response.StatusCode}: {body}");
        Assert.DoesNotContain("\"email\"", body);
        Assert.DoesNotContain("\"phoneNumber\"", body);
        return (await response.Content.ReadFromJsonAsync<MemberDirectoryPage>())!;
    }

    private static ApplicationUser NewUser(string name, UserStatus status = UserStatus.Active) => new()
    {
        Id = Guid.NewGuid(),
        DisplayName = name,
        FullName = name,
        Email = $"{Guid.NewGuid():N}@test.local",
        Status = status
    };

    private static RoleAssignment Assign(ApplicationDbContext db, ClubMembership membership, Department department, ClubRole role)
    {
        var departmentMembership = new DepartmentMembership(membership.Id, department.Id);
        var assignment = new RoleAssignment(departmentMembership.Id, role.Id);
        db.AddRange(departmentMembership, assignment);
        return assignment;
    }
}
