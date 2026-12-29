$ErrorActionPreference = 'Stop'
$rootPath = [System.IO.Path]::GetFullPath($PSScriptRoot)
$port = 8765
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)

function Send-HttpResponse {
  param(
    [System.Net.Sockets.NetworkStream]$Stream,
    [int]$StatusCode,
    [string]$StatusText,
    [string]$ContentType,
    [byte[]]$Body,
    [bool]$HeadRequest
  )

  $bodyLength = if ($null -eq $Body) { 0 } else { $Body.Length }
  $headerText = "HTTP/1.1 $StatusCode $StatusText`r`nContent-Type: $ContentType`r`nContent-Length: $bodyLength`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headerText)
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  if (-not $HeadRequest -and $bodyLength -gt 0) {
    $Stream.Write($Body, 0, $bodyLength)
  }
}

try {
  $listener.Start()
} catch {
  Write-Host "Could not start the local server on port $port. Another app may already be using it." -ForegroundColor Red
  Write-Host $_.Exception.Message
  Read-Host 'Press Enter to close'
  exit 1
}

$globalHotkeys = $null
try {
  Add-Type -TypeDefinition @'
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;

public sealed class TeamWarGlobalHotkeys {
  public readonly ConcurrentQueue<string> Events = new ConcurrentQueue<string>();
  private readonly ManualResetEvent ready = new ManualResetEvent(false);
  private Thread worker;
  private uint threadId;
  public string Status { get; private set; }

  [StructLayout(LayoutKind.Sequential)]
  private struct NativeMessage {
    public IntPtr hwnd;
    public uint message;
    public UIntPtr wParam;
    public IntPtr lParam;
    public uint time;
    public int x;
    public int y;
  }

  [DllImport("user32.dll", SetLastError = true)] private static extern bool RegisterHotKey(IntPtr hwnd, int id, uint modifiers, uint key);
  [DllImport("user32.dll")] private static extern bool UnregisterHotKey(IntPtr hwnd, int id);
  [DllImport("user32.dll")] private static extern int GetMessage(out NativeMessage message, IntPtr hwnd, uint min, uint max);
  [DllImport("user32.dll")] private static extern bool PeekMessage(out NativeMessage message, IntPtr hwnd, uint min, uint max, uint remove);
  [DllImport("user32.dll")] private static extern bool PostThreadMessage(uint threadId, uint message, UIntPtr wParam, IntPtr lParam);
  [DllImport("kernel32.dll")] private static extern uint GetCurrentThreadId();

  public void Start() {
    worker = new Thread(MessageLoop);
    worker.IsBackground = true;
    worker.Name = "Team War global hotkeys";
    worker.Start();
    ready.WaitOne(2500);
  }

  public string[] Drain() {
    var actions = new List<string>();
    string action;
    while (Events.TryDequeue(out action)) actions.Add(action);
    return actions.ToArray();
  }

  public void Stop() {
    if (threadId != 0) PostThreadMessage(threadId, 0x0012, UIntPtr.Zero, IntPtr.Zero);
    if (worker != null) worker.Join(1000);
  }

  private void MessageLoop() {
    threadId = GetCurrentThreadId();
    NativeMessage message;
    PeekMessage(out message, IntPtr.Zero, 0, 0, 0);
    const uint noRepeat = 0x4000;
    bool f8 = RegisterHotKey(IntPtr.Zero, 8, noRepeat, 0x77);
    bool f9 = RegisterHotKey(IntPtr.Zero, 9, noRepeat, 0x78);
    bool f10 = RegisterHotKey(IntPtr.Zero, 10, noRepeat, 0x79);
    var active = new List<string>();
    var unavailable = new List<string>();
    if (f8) active.Add("F8"); else unavailable.Add("F8");
    if (f9) active.Add("F9"); else unavailable.Add("F9");
    if (f10) active.Add("F10"); else unavailable.Add("F10");
    Status = active.Count == 0 ? "Global shortcuts unavailable; the keys may already be in use." : "Global shortcuts active: " + String.Join(", ", active);
    if (unavailable.Count > 0 && active.Count > 0) Status += "; unavailable: " + String.Join(", ", unavailable);
    ready.Set();
    try {
      int result;
      while ((result = GetMessage(out message, IntPtr.Zero, 0, 0)) > 0) {
        if (message.message != 0x0312) continue;
        uint id = message.wParam.ToUInt32();
        if (id == 8) Events.Enqueue("toggleOverlay");
        else if (id == 9) Events.Enqueue("startRound");
        else if (id == 10) Events.Enqueue("endRound");
      }
    } finally {
      if (f8) UnregisterHotKey(IntPtr.Zero, 8);
      if (f9) UnregisterHotKey(IntPtr.Zero, 9);
      if (f10) UnregisterHotKey(IntPtr.Zero, 10);
    }
  }
}
'@
  $globalHotkeys = [TeamWarGlobalHotkeys]::new()
  $globalHotkeys.Start()
  Write-Host $globalHotkeys.Status -ForegroundColor Cyan
} catch {
  Write-Host 'Could not register system-wide hotkeys. The overlay page still accepts keys while focused.' -ForegroundColor Yellow
  Write-Host $_.Exception.Message -ForegroundColor DarkYellow
}

$hotkeyHistory = [System.Collections.Generic.List[object]]::new()
$hotkeyEventId = 0

$settingsUrl = "http://127.0.0.1:$port/settings.html"
Write-Host 'Team War is running locally.' -ForegroundColor Green
Write-Host "Settings:         $settingsUrl"
Write-Host "Default overlay:  http://127.0.0.1:$port/overlay.html"
Write-Host 'TikFinity:        ws://localhost:21213/'
Write-Host 'Keep this window open while using the overlay and its global hotkeys. Press Ctrl+C to stop the server.'
try { Start-Process $settingsUrl } catch { Write-Host "Open this settings link in your browser: $settingsUrl" }

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    $stream = $null
    try {
      $stream = $client.GetStream()
      $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($requestLine)) { continue }
      $request = $requestLine.Split(' ', 3)
      if ($request.Length -lt 2) {
        Send-HttpResponse $stream 400 'Bad Request' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('Bad Request')) $false
        continue
      }
      while ($true) {
        $headerLine = $reader.ReadLine()
        if ($null -eq $headerLine -or $headerLine.Length -eq 0) { break }
      }

      $method = $request[0].ToUpperInvariant()
      $headRequest = $method -eq 'HEAD'
      if ($method -ne 'GET' -and -not $headRequest) {
        Send-HttpResponse $stream 405 'Method Not Allowed' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('Method Not Allowed')) $false
        continue
      }

      $requestPath = ($request[1] -split '\?', 2)[0]
      $decodedPath = [System.Uri]::UnescapeDataString($requestPath)
      if ($decodedPath -eq '/__teamwar-hotkeys') {
        if ($null -ne $globalHotkeys) {
          foreach ($action in $globalHotkeys.Drain()) {
            $hotkeyEventId += 1
            $hotkeyHistory.Add([pscustomobject]@{ id = $hotkeyEventId; action = $action })
          }
          if ($hotkeyHistory.Count -gt 64) { $hotkeyHistory.RemoveRange(0, $hotkeyHistory.Count - 64) }
        }
        $afterId = 0
        $initialize = $request[1] -match '[?&]init=1(?:&|$)'
        if (-not $initialize -and $request[1] -match '[?&]after=(\d+)') { $afterId = [long]$Matches[1] }
        if ($initialize) { $afterId = $hotkeyEventId }
        $events = @($hotkeyHistory | Where-Object { $_.id -gt $afterId })
        $hotkeyJson = ConvertTo-Json -InputObject @{ latest = $hotkeyEventId; events = $events } -Depth 4 -Compress
        Send-HttpResponse $stream 200 'OK' 'application/json; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes($hotkeyJson)) $headRequest
        continue
      }
      if ($decodedPath -eq '/') { $decodedPath = '/settings.html' }
      $relativePath = $decodedPath.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
      $filePath = [System.IO.Path]::GetFullPath((Join-Path $rootPath $relativePath))
      $rootPrefix = $rootPath.TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
      if (-not $filePath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-HttpResponse $stream 403 'Forbidden' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('Forbidden')) $headRequest
        continue
      }
      if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
        Send-HttpResponse $stream 404 'Not Found' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('Not Found')) $headRequest
        continue
      }

      $contentType = switch ([System.IO.Path]::GetExtension($filePath).ToLowerInvariant()) {
        '.html' { 'text/html; charset=utf-8' }
        '.js'   { 'application/javascript; charset=utf-8' }
        '.css'  { 'text/css; charset=utf-8' }
        '.json' { 'application/json; charset=utf-8' }
        '.png'  { 'image/png' }
        '.webp' { 'image/webp' }
        '.ico'  { 'image/x-icon' }
        default { 'application/octet-stream' }
      }
      $body = [System.IO.File]::ReadAllBytes($filePath)
      Send-HttpResponse $stream 200 'OK' $contentType $body $headRequest
    } catch {
      try { Send-HttpResponse $stream 500 'Internal Server Error' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('Internal Server Error')) $false } catch {}
      Write-Host $_.Exception.Message -ForegroundColor DarkYellow
    } finally {
      if ($null -ne $stream) { $stream.Dispose() }
      $client.Dispose()
    }
  }
} finally {
  $listener.Stop()
  if ($null -ne $globalHotkeys) { $globalHotkeys.Stop() }
}
