namespace GdscSharingPlatform.Application.Common.Interfaces;

public interface ISharingImageStorage
{
    Task<string> SaveAsync(FileUpload upload, CancellationToken cancellationToken);
}
