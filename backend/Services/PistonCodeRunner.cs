using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace DevForge.Services;

/// <summary>Result of a bounded code execution.</summary>
public sealed record ExecutionResponse(bool Success, string[] Logs, string? Error = null);

public interface ICodeRunner
{
    Task<(int StatusCode, ExecutionResponse Response)> ExecuteAsync(
        string language, string code, CancellationToken cancellationToken);
}

public sealed class PistonCodeRunner(HttpClient client, ILogger<PistonCodeRunner> logger) : ICodeRunner
{
    private const int MaxOutput = 8_000;

    public async Task<(int StatusCode, ExecutionResponse Response)> ExecuteAsync(
        string language, string code, CancellationToken cancellationToken)
    {
        var isCsharp = language == "csharp";
        if (language == "sql") code = SqlSandbox.CreateProgram(code);
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "api/v2/execute")
            {
                Content = JsonContent.Create(new
                {
                    language = isCsharp ? "csharp.net" : "python",
                    version = isCsharp ? "5.0.201" : "3.12.0",
                    files = new[] { new { name = isCsharp ? "main.cs" : "main.py", content = code } },
                    stdin = "",
                    compile_timeout = 20_000,
                    run_timeout = 5_000,
                    compile_memory_limit = 1_073_741_824,
                    run_memory_limit = 268_435_456
                })
            };
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(TimeSpan.FromSeconds(28));
            using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
            if (!response.IsSuccessStatusCode)
                return Unavailable();

            // A misconfigured runner must not be able to buffer unlimited output in the API.
            await response.Content.LoadIntoBufferAsync(128 * 1024, timeout.Token);
            var result = await response.Content.ReadFromJsonAsync<PistonResult>(cancellationToken: timeout.Token);
            if (result is null || (result.Compile is null && result.Run is null))
                return Unavailable();

            var compileSucceeded = result.Compile is null || result.Compile.Succeeded;
            var success = compileSucceeded && result.Run?.Succeeded == true;
            var output = string.Join("\n", new[] { compileSucceeded ? null : result.Compile?.Output, result.Run?.Output }
                .Where(part => !string.IsNullOrWhiteSpace(part)));
            if (output.Length > MaxOutput) output = output[..MaxOutput];

            return (200, new ExecutionResponse(success,
                output.Split('\n', StringSplitOptions.RemoveEmptyEntries).Take(100).ToArray(),
                success ? null : string.IsNullOrWhiteSpace(output) ? "Execution failed or exceeded its resource limits." : output));
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return (503, new ExecutionResponse(false, [], "Execution timed out."));
        }
        catch (Exception exception) when (exception is HttpRequestException or JsonException or IOException)
        {
            logger.LogWarning("Execution service unavailable ({ErrorType})", exception.GetType().Name);
            return Unavailable();
        }
    }

    private static (int, ExecutionResponse) Unavailable() =>
        (503, new ExecutionResponse(false, [], "The isolated runner is unavailable. Please try again later."));

    private sealed record PistonResult(PistonStage? Compile, PistonStage? Run);
    private sealed record PistonStage(int? Code, string? Signal, string? Output)
    {
        [JsonIgnore]
        public bool Succeeded => Code == 0 && string.IsNullOrEmpty(Signal);
    }
}
