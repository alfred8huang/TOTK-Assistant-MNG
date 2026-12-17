import Foundation

/// 局域网共享：开关、8 位访问密码、登录会话与限速。本机访问始终放行。
final class Access {
    private let lock = NSLock()
    private var sessions: [String: Date] = [:]
    private var failures: [String: [Date]] = [:]

    var enabled: Bool { Config.shared.get("lan_enabled") as? Bool ?? false }

    var code: String {
        if let c = Config.shared.get("access_code") as? String, c.count == 8 { return c }
        let c = Access.newCode()
        Config.shared.set("access_code", c)
        return c
    }

    private static func newCode() -> String { String(format: "%08d", Int.random(in: 0..<100_000_000)) }

    func setEnabled(_ on: Bool) {
        Config.shared.set("lan_enabled", on)
        if !on { lock.lock(); sessions.removeAll(); lock.unlock() }
    }

    func rotate() {
        Config.shared.set("access_code", Access.newCode())
        lock.lock(); sessions.removeAll(); lock.unlock()
    }

    func allowed(_ remote: String) -> Bool { isLoopback(remote) || enabled }

    func authenticated(_ req: HTTPRequest) -> Bool {
        if req.isLoopback { return true }
        guard enabled, let token = req.cookies["totk_session"] else { return false }
        lock.lock(); defer { lock.unlock() }
        guard let exp = sessions[token], exp > Date() else { sessions.removeValue(forKey: token); return false }
        return true
    }

    func login(_ ip: String, _ given: String) -> (String?, Int) {
        lock.lock(); defer { lock.unlock() }
        let now = Date()
        let recent = (failures[ip] ?? []).filter { now.timeIntervalSince($0) < 60 }
        failures[ip] = recent
        if recent.count >= 5 { return (nil, 429) }
        let digits = given.filter(\.isNumber)
        guard enabled, digits == code else { failures[ip, default: []].append(now); return (nil, 401) }
        var bytes = [UInt8](repeating: 0, count: 24)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        let token = bytes.map { String(format: "%02x", $0) }.joined()
        sessions[token] = now.addingTimeInterval(86400)
        return (token, 200)
    }

    func hosts(_ port: UInt16) -> [String] {
        var h = ["127.0.0.1:\(port)", "localhost:\(port)", "[::1]:\(port)"]
        if enabled { h += (Access.addresses().lan + Access.addresses().tailscale).map { "\($0):\(port)" } }
        return h
    }

    func info(_ port: UInt16, local: Bool) -> [String: Any] {
        let a = Access.addresses()
        var out: [String: Any] = [
            "lan_enabled": enabled, "port": Int(port),
            "urls": enabled ? a.lan.map { "http://\($0):\(port)/" } : [],
            "tailscale_urls": enabled ? a.tailscale.map { "http://\($0):\(port)/" } : [],
        ]
        if local { out["access_code"] = code }
        return out
    }

    private func isLoopback(_ r: String) -> Bool { r == "127.0.0.1" || r == "::1" || r.hasPrefix("127.") || r == "::ffff:127.0.0.1" }

    /// 本机 IPv4 地址：普通局域网与 Tailscale（100.64.0.0/10）分开列出。
    static func addresses() -> (lan: [String], tailscale: [String]) {
        var lan: [String] = [], ts: [String] = []
        var ifap: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&ifap) == 0, let first = ifap else { return ([], []) }
        defer { freeifaddrs(ifap) }
        for p in sequence(first: first, next: { $0.pointee.ifa_next }) {
            let flags = Int32(p.pointee.ifa_flags)
            guard let sa = p.pointee.ifa_addr, sa.pointee.sa_family == UInt8(AF_INET),
                  flags & IFF_UP != 0, flags & IFF_LOOPBACK == 0 else { continue }
            var buf = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            guard getnameinfo(sa, socklen_t(sa.pointee.sa_len), &buf, socklen_t(buf.count), nil, 0, NI_NUMERICHOST) == 0 else { continue }
            let ip = String(cString: buf)
            let parts = ip.split(separator: ".").compactMap { Int($0) }
            if parts.count == 4, parts[0] == 100, (64...127).contains(parts[1]) { ts.append(ip) }
            else if parts.count == 4, !(parts[0] == 169 && parts[1] == 254) { lan.append(ip) }
        }
        return (Array(Set(lan)).sorted(), Array(Set(ts)).sorted())
    }
}
