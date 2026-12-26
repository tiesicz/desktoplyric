# Bruecke zur Windows-Mediensitzung (GlobalSystemMediaTransportControls).
# Liest pro Zeile einen Befehl von stdin und antwortet mit genau einer JSON-Zeile.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]

$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1

function Await($op, [Type]$type) {
  $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  [void]$t.Wait(4000)
  $t.Result
}

$asStream = [System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsStreamForRead' -and $_.GetParameters().Count -eq 1
} | Select-Object -First 1

$ns = 'Windows.Media.Control.GlobalSystemMediaTransportControlsSession'
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Type]"${ns}Manager")
$lastKey = ''
$coverSends = 0

function Get-State {
  $s = $mgr.GetCurrentSession()
  if (-not $s) { return '{}' }
  $p = Await ($s.TryGetMediaPropertiesAsync()) ([Type]"${ns}MediaProperties")
  $tl = $s.GetTimelineProperties()
  $pb = $s.GetPlaybackInfo()
  $playing = [int]$pb.PlaybackStatus -eq 4
  $pos = $tl.Position.TotalMilliseconds
  if ($playing -and $tl.LastUpdatedTime.Year -gt 2000) { $pos += ([DateTimeOffset]::Now - $tl.LastUpdatedTime).TotalMilliseconds }
  $key = "$($s.SourceAppUserModelId)|$($p.Title)|$($p.Artist)"
  # Manche Player setzen das neue Cover erst kurz nach dem Titel: die ersten 3 Abfragen nach einem Wechsel senden das Cover mit
  if ($key -ne $script:lastKey) { $script:lastKey = $key; $script:coverSends = 3 }
  $cover = $null
  if ($script:coverSends -gt 0 -and $p.Thumbnail) {
    $script:coverSends--
    try {
      $stream = Await ($p.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
      # Reflection statt PS-Overload-Bindung: PowerShell sieht das WinRT-Objekt nur als __ComObject
      $ms = New-Object IO.MemoryStream
      $asStream.Invoke($null, @($stream)).CopyTo($ms)
      $bytes = $ms.ToArray()
      $type = if ($bytes[0] -eq 0x89) { 'image/png' } else { 'image/jpeg' }
      $cover = "data:$type;base64," + [Convert]::ToBase64String($bytes)
    } catch { }
  }
  return (@{
    key = $key; app = $s.SourceAppUserModelId; title = $p.Title; artist = $p.Artist; album = $p.AlbumTitle
    playing = $playing; posMs = [int64]$pos; durMs = [int64]$tl.EndTime.TotalMilliseconds; cover = $cover
    canSeek = $pb.Controls.IsPlaybackPositionEnabled
  } | ConvertTo-Json -Compress)
}

while ($null -ne ($line = [Console]::In.ReadLine())) {
  $parts = $line.Split(' ', 2)
  $out = '{}'
  try {
    $s = $mgr.GetCurrentSession()
    switch ($parts[0]) {
      'state'    { $out = Get-State }
      'toggle'   { if ($s) { $null = Await ($s.TryTogglePlayPauseAsync()) ([bool]) } }
      'next'     { if ($s) { $null = Await ($s.TrySkipNextAsync()) ([bool]) } }
      'previous' { if ($s) { $null = Await ($s.TrySkipPreviousAsync()) ([bool]) } }
      'seek'     { if ($s) { $null = Await ($s.TryChangePlaybackPositionAsync([int64]$parts[1] * 10000)) ([bool]) } }
    }
  } catch {
    $out = (@{ error = $_.Exception.Message } | ConvertTo-Json -Compress)
  }
  [Console]::Out.WriteLine($out)
  [Console]::Out.Flush()
}


