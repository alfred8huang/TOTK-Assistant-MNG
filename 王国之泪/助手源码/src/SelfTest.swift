import Foundation

/// `王国之泪助手 --selftest OUT.json` — 在备用端口启动真实服务，逐个请求只读接口，写报告后退出。不会启动游戏。
enum SelfTest {
    static func run(out: String) -> Never {
        var report: [[String: Any]] = []
        for (height, expected) in [(-301, "depths"), (-300, "surface"), (1000, "surface"), (1001, "sky")] {
            let actual = Progress.layer(Double(height))
            report.append(["name": "layer.\(height)", "ok": actual == expected, "detail": actual])
        }
        if let root = Paths.testRoot {
            let folder = root.appendingPathComponent("Contents/Resources/totk/extracted/v143/romfs-patches-out/2560x1440")
            let token = UUID().uuidString
            do {
                let sample = Data(token.utf8)
                try writeAtomic(sample, to: folder.appendingPathComponent("sample"))
                let row = "sample\t\(sample.count)\t\(sha256Hex(sample))\n"
                try writeAtomic(Data(row.utf8), to: folder.appendingPathComponent("manifest.tsv"))
                DispatchQueue.concurrentPerform(iterations: 32) { i in
                    do {
                        try Graphics.shared.checkResources(game: root, resolution: "1600x900")
                        log("\(token)-\(i).")
                    } catch { log("resource check failed: \(error)") }
                }
                let lines = try String(contentsOf: Paths.support.appendingPathComponent("companion.log"), encoding: .utf8)
                    .split(separator: "\n").filter { $0.contains(token) }
                let ok = lines.count == 32 && (0..<32).allSatisfy { i in lines.contains { $0.hasSuffix("\(token)-\(i).") } }
                report.append(["name": "parallel.resources.log", "ok": ok, "detail": "\(lines.count) lines"])
            } catch {
                report.append(["name": "parallel.resources.log", "ok": false, "detail": "\(error)"])
            }
        }
        let server = CompanionServer(port: 18772)
        let ready = DispatchSemaphore(value: 0)
        do { try server.start { st in if st == "ready" || st.hasPrefix("failed") { ready.signal() } } }
        catch { report.append(["name": "server.start", "ok": false, "detail": "\(error)"]) }
        _ = ready.wait(timeout: .now() + 5)

        func call(_ path: String, method: String = "GET", body: [String: Any]? = nil, check: (Int, Data) -> (Bool, String)) {
            var req = URLRequest(url: URL(string: "http://127.0.0.1:18772" + path)!)
            req.httpMethod = method
            req.timeoutInterval = 30
            if let body {
                req.httpBody = jsonData(body)
                req.setValue("application/json", forHTTPHeaderField: "Content-Type")
                req.setValue("http://127.0.0.1:18772", forHTTPHeaderField: "Origin")
            }
            let sem = DispatchSemaphore(value: 0)
            var status = 0; var data = Data(); var err = ""
            let t0 = Date()
            URLSession.shared.dataTask(with: req) { d, r, e in
                status = (r as? HTTPURLResponse)?.statusCode ?? 0; data = d ?? Data(); err = e.map { "\($0)" } ?? ""; sem.signal()
            }.resume()
            _ = sem.wait(timeout: .now() + 35)
            let (ok, detail) = err.isEmpty ? check(status, data) : (false, err)
            report.append(["name": "\(method) \(path)", "ok": ok, "status": status, "ms": Int(Date().timeIntervalSince(t0) * 1000), "detail": detail])
        }
        func obj(_ d: Data) -> [String: Any] { (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] ?? [:] }

        // 存档读取：哈希向量与合成存档（不依赖真实存档）
        report.append(["name": "murmur3", "ok": Murmur3.hash32("Clear") == 0x62965740 && Murmur3.hash32("Appear") == 0x7698141c && Murmur3.hash32("Open") == 0x1818ec02,
                       "detail": String(Murmur3.hash32("Clear"), radix: 16)])
        func le(_ v: UInt32) -> [UInt8] { return [UInt8(v & 0xff), UInt8((v >> 8) & 0xff), UInt8((v >> 16) & 0xff), UInt8((v >> 24) & 0xff)] }
        var blob: [UInt8] = le(Progress.magic) + [UInt8](repeating: 0, count: 0x24)
        blob += le(Murmur3.hash32("DungeonState.Dungeon000")) + le(Murmur3.hash32("Clear"))
        blob += le(Murmur3.hash32("DungeonState.Dungeon001")) + le(Murmur3.hash32("Hidden"))
        blob += le(Murmur3.hash32("IsActivateCannon.Tower01")) + le(1)
        blob += le(Progress.tableEndKey) + le(0) + [UInt8](repeating: 0, count: 16)
        // 位置指针：把三个 Float 放在合成存档末尾，键值指向它
        let posOff = UInt32(blob.count)
        blob += le(Float(100).bitPattern) + le(Float(1205).bitPattern) + le(Float(-300).bitPattern)
        if let t = Progress.table(blob) {
            let pl = Progress.player(blob, t.merging([Progress.hashSavePos: posOff]) { a, _ in a })
            report.append(["name": "progress.player", "ok": (pl.player["lat"] as? Double) == 300 && (pl.player["layer"] as? String) == "sky", "detail": "\(pl.player)"])

            let r = Progress.evaluate(t, markers: [(id: "Dungeon000", type: "shrine"), (id: "Dungeon001", type: "shrine"), (id: "Tower01", type: "tower")])
            report.append(["name": "progress.parse", "ok": r.done["Dungeon000"] == true && r.done["Dungeon001"] == nil && r.done["Tower01"] == true,
                           "detail": "done=\(r.done.count) found=\(r.found.count)"])
        } else {
            report.append(["name": "progress.parse", "ok": false, "detail": "table nil"])
        }

        call("/launcher") { s, d in (s == 200 && String(decoding: d, as: UTF8.self).contains("page-home"), "\(d.count) bytes") }
        call("/") { s, d in (s == 200 && String(decoding: d, as: UTF8.self).contains("leaflet"), "\(d.count) bytes") }
        for a in ["/app.js", "/style.css", "/map-guides.js", "/extras.js", "/launcher.js", "/launcher.css", "/assets/leaflet.js", "/assets/markers.json", "/assets/journey.json",
                  "/assets/labels.json", "/assets/icons/shrine.png", "/assets/cheats.js", "/assets/cheat-catalog.json",
                  "/assets/wish-catalog.json", "/editor/zelda-totk/index.html", "/editor/savegame-editor.js"] {
            call(a) { s, d in (s == 200 && d.count > 100, "\(d.count) bytes") }
        }
        call("/assets/markers.json") { s, d in
            let n = ((try? JSONSerialization.jsonObject(with: d)) as? [Any])?.count ?? 0
            return (s == 200 && n > 1000, "\(n) markers")
        }
        call("/../Info.plist") { s, _ in (s == 404, "traversal blocked") }
        call("/assets/../launcher.html") { s, _ in (s == 404, "traversal blocked") }
        call("/api/state") { s, d in (s == 200 && obj(d)["status"] != nil, String(describing: obj(d)["status"] ?? "")) }
        call("/api/service") { s, d in (s == 200 && obj(d)["port"] != nil, "lan=\(obj(d)["lan_enabled"] ?? "")") }
        call("/api/graphics") { s, d in (s == 200 && obj(d)["label"] != nil, String(describing: obj(d)["label"] ?? "")) }
        call("/api/offline") { s, d in (s == 200 && obj(d)["tiles"] != nil, "mode=\(obj(d)["mode"] ?? "")") }
        call("/api/progress") { s, d in (s == 200, String(describing: obj(d)["message"] ?? "")) }
        call("/api/journal") { s, _ in (s == 200, "ok") }
        call("/api/game") { s, d in (s == 200, "found=\(obj(d)["found"] ?? "")") }
        call("/api/wish") { s, d in (s == 200 && obj(d)["available"] as? Bool == true, "catalog=\(obj(d)["catalog"] ?? "")") }
        call("/api/guides/selftest-note", method: "POST", body: ["note": "自检"]) { s, d in (s == 200 && obj(d)["note"] as? String == "自检", "write ok") }
        call("/api/guides/selftest-note") { s, d in (s == 200 && obj(d)["note"] as? String == "自检", "read back ok") }
        try? FileManager.default.removeItem(at: Paths.support.appendingPathComponent("journal/selftest-note.json"))
        call("/api/wish", method: "POST", body: ["index": 0]) { s, d in (s == 409, String(describing: obj(d)["error"] ?? "")) }
        call("/api/launch", method: "GET") { s, _ in (s == 404, "GET does not launch") }
        call("/tiles/surface/0/0_0.jpg") { s, d in (s == 200 && d.starts(with: [0xFF, 0xD8]), s == 200 ? "\(d.count) bytes" : "需要网络或离线包") }

        let passed = report.filter { $0["ok"] as? Bool == true }.count
        let summary: [String: Any] = ["passed": passed, "total": report.count, "time": ISO8601DateFormatter().string(from: Date()), "checks": report]
        try? jsonData(summary).write(to: URL(fileURLWithPath: out))
        print("自检：\(passed) / \(report.count) 通过")
        for r in report where r["ok"] as? Bool != true { print("  ✗ \(r["name"] ?? "") \(r["status"] ?? "") \(r["detail"] ?? "")") }
        exit(passed == report.count ? 0 : 1)
    }
}
