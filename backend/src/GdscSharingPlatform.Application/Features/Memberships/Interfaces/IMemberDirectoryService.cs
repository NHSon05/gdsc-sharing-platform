using GdscSharingPlatform.Application.Features.Memberships.Models;

namespace GdscSharingPlatform.Application.Features.Memberships.Interfaces;

public interface IMemberDirectoryService
{
    Task<MemberDirectoryPage> ListAsync(MemberDirectoryQuery query, CancellationToken cancellationToken);
}
