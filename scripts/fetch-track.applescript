-- Queries Music.app ONLY. Ignores Spotify, Safari, browsers, other media apps.
-- Emits tab-separated values on stdout, or "idle" if nothing is playing.

tell application "System Events"
  set musicRunning to (name of processes) contains "Music"
end tell

if not musicRunning then
  return "idle"
end if

tell application "Music"
  try
    if player state is not playing then return "idle"
    set t to current track
    set trackName to name of t
    set trackArtist to artist of t
    set trackAlbum to album of t
    return trackName & tab & trackArtist & tab & trackAlbum
  on error
    return "idle"
  end try
end tell
