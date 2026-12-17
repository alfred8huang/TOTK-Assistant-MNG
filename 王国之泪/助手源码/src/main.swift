import AppKit
import Darwin

// 合并版:助手再开一个实例并带 HC_RUN_GAME=1 时,这个实例直接变成游戏(execv 到 Contents/MacOS/TOTK)。
if getenv("HC_RUN_GAME") != nil {
    unsetenv("HC_RUN_GAME")
    if let d = getenv("HC_GAME_DYLD") {
        setenv("DYLD_INSERT_LIBRARIES", String(cString: d), 1)
        unsetenv("HC_GAME_DYLD")
    }
    let exe = (Bundle.main.bundlePath as NSString).appendingPathComponent("Contents/MacOS/TOTK")
    var argv: [UnsafeMutablePointer<CChar>?] = [strdup(exe)]
    for a in CommandLine.arguments.dropFirst() { argv.append(strdup(a)) }
    argv.append(nil)
    execv(exe, &argv)
    FileHandle.standardError.write(Data("[merged] 无法启动游戏程序 \(exe): \(String(cString: strerror(errno)))\n".utf8))
    exit(127)
}

let args = CommandLine.arguments
if let i = args.firstIndex(of: "--selftest") {
    let out = i + 1 < args.count ? args[i + 1] : NSTemporaryDirectory() + "companion-selftest.json"
    DispatchQueue.global().async { SelfTest.run(out: out) }
    RunLoop.main.run()
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
