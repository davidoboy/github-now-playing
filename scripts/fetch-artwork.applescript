-- Writes the current Music.app track artwork raw bytes to the given POSIX path.
-- Usage: osascript fetch-artwork.applescript /absolute/output/path
on run argv
  if (count of argv) < 1 then return "no-path"
  set outPath to item 1 of argv

  tell application "System Events"
    set musicRunning to (name of processes) contains "Music"
  end tell
  if not musicRunning then return "idle"

  tell application "Music"
    try
      if player state is not playing then return "idle"
      if (count of artworks of current track) is 0 then return "no-art"
      set artData to data of artwork 1 of current track
    on error
      return "idle"
    end try
  end tell

  try
    set fh to open for access POSIX file outPath with write permission
    set eof of fh to 0
    write artData to fh
    close access fh
    return "ok"
  on error errMsg
    try
      close access POSIX file outPath
    end try
    return "err:" & errMsg
  end try
end run
