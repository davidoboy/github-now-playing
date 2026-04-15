// Subscribes to Music.app's distributed "playerInfo" notification and runs
// scripts/update.js on each event. Idle cost ~0 CPU — sleeps on mach-port IPC.

import Foundation

let env = ProcessInfo.processInfo.environment
let root = env["WATCHER_ROOT"] ?? FileManager.default.currentDirectoryPath
let nodeBin = env["NODE_BIN"] ?? "/usr/bin/env"
let updateScript = "\(root)/scripts/update.js"
let debounceSeconds: TimeInterval = 2.0

let lock = NSLock()
var lastRun = Date.distantPast

func log(_ msg: String) {
  fputs("[\(Date())] \(msg)\n", stdout)
  fflush(stdout)
}

func logErr(_ msg: String) {
  fputs("[\(Date())] \(msg)\n", stderr)
  fflush(stderr)
}

func runUpdate(reason: String) {
  lock.lock()
  let now = Date()
  if now.timeIntervalSince(lastRun) < debounceSeconds {
    lock.unlock()
    return
  }
  lastRun = now
  lock.unlock()

  DispatchQueue.global(qos: .utility).async {
    let task = Process()
    task.launchPath = nodeBin
    task.arguments = [updateScript]
    task.qualityOfService = .utility
    do {
      try task.run()
      task.waitUntilExit()
      log("update(\(reason)) exit=\(task.terminationStatus)")
    } catch {
      logErr("spawn failed (\(reason)): \(error)")
    }
  }
}

let nc = DistributedNotificationCenter.default()
nc.addObserver(
  forName: NSNotification.Name("com.apple.Music.playerInfo"),
  object: nil,
  queue: .main
) { _ in
  runUpdate(reason: "playerInfo")
}

log("music-watcher started root=\(root) node=\(nodeBin)")
runUpdate(reason: "startup")

RunLoop.main.run()
