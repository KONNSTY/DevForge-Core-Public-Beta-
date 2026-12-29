using System.Threading.RateLimiting;
using DevForge.Services;
using Microsoft.AspNetCore.RateLimiting;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 128 * 1024);
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks();
builder.Services.AddProblemDetails();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddConcurrencyLimiter("execution", limiter =>
    {
        limiter.PermitLimit = 3;
        limiter.QueueLimit = 0;
    });
});
builder.Services.AddHttpClient<ICodeRunner, PistonCodeRunner>(client =>
{
    var address = builder.Configuration["Piston:Url"] ?? "http://127.0.0.1:2000";
    client.BaseAddress = new Uri(address.TrimEnd('/') + "/");
    client.Timeout = TimeSpan.FromSeconds(30);
});

var app = builder.Build();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseRateLimiter();
if (app.Environment.IsDevelopment()) app.MapOpenApi();

app.MapHealthChecks("/health/live");
app.MapHealthChecks("/health/ready");
app.MapHealthChecks("/health");

app.MapPost("/api/v1/execute/{language}", async (
    string language, CodeExecutionRequest request, ICodeRunner runner, CancellationToken cancellationToken) =>
{
    if (language is not ("csharp" or "python" or "sql"))
        return Results.BadRequest(new ExecutionResponse(false, [], "Only Python, C# and SQL are supported."));
    if (string.IsNullOrWhiteSpace(request.Code))
        return Results.BadRequest(new ExecutionResponse(false, [], "Code cannot be empty."));
    if (request.Code.Length > 20_000)
        return Results.Json(new ExecutionResponse(false, [], "Code is limited to 20,000 characters."), statusCode: 413);

    var result = await runner.ExecuteAsync(language, request.Code, cancellationToken);
    return Results.Json(result.Response, statusCode: result.StatusCode);
})
.WithName("ExecuteCode")
.WithSummary("Run Python, C# or SQL in the isolated execution service")
.Produces<ExecutionResponse>()
.Produces<ExecutionResponse>(400)
.Produces<ExecutionResponse>(413)
.Produces<ExecutionResponse>(503)
.RequireRateLimiting("execution");

app.Run();

/// <summary>Source code to execute in the sandbox.</summary>
public sealed record CodeExecutionRequest(string? Code);
