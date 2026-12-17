import Foundation
import Network

struct HTTPRequest {
    var method = ""
    var path = "/"
    var query: [String: String] = [:]
    var headers: [String: String] = [:]
    var body = Data()
    var remote = ""

    var isLoopback: Bool { remote == "127.0.0.1" || remote == "::1" || remote.hasPrefix("127.") || remote == "::ffff:127.0.0.1" }
    var contentType: String { (headers["content-type"] ?? "").split(separator: ";").first.map { $0.trimmingCharacters(in: .whitespaces).lowercased() } ?? "" }
    var jsonBody: [String: Any]? { (try? JSONSerialization.jsonObject(with: body)) as? [String: Any] }
    var cookies: [String: String] {
        var out: [String: String] = [:]
        for part in (headers["cookie"] ?? "").split(separator: ";") {
            let kv = part.split(separator: "=", maxSplits: 1).map { $0.trimmingCharacters(in: .whitespaces) }
            if kv.count == 2 { out[kv[0]] = kv[1] }
        }
        return out
    }
}

struct HTTPResponse {
    var status: Int = 200
    var headers: [(String, String)] = []
    var body = Data()

    static func json(_ obj: Any, status: Int = 200) -> HTTPResponse {
        HTTPResponse(status: status, headers: [("Content-Type", "application/json; charset=utf-8"), ("Cache-Control", "no-store")], body: jsonData(obj))
    }
    static func error(_ message: String, _ status: Int = 400) -> HTTPResponse { .json(["error": message], status: status) }
    static func data(_ d: Data, type: String, cache: String = "no-store") -> HTTPResponse {
        HTTPResponse(status: 200, headers: [("Content-Type", type), ("Cache-Control", cache)], body: d)
    }
    static var notFound: HTTPResponse { HTTPResponse(status: 404, headers: [("Content-Type", "text/plain; charset=utf-8")], body: Data("Not found".utf8)) }

    func serialized() -> Data {
        let reason = [200: "OK", 204: "No Content", 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found",
                      405: "Method Not Allowed", 409: "Conflict", 413: "Payload Too Large", 415: "Unsupported Media Type",
                      429: "Too Many Requests", 500: "Internal Server Error", 501: "Not Implemented", 502: "Bad Gateway",
                      503: "Service Unavailable", 504: "Gateway Timeout"][status] ?? "Status"
        var head = "HTTP/1.1 \(status) \(reason)\r\nContent-Length: \(body.count)\r\nConnection: close\r\n"
        head += "X-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n"
        for (k, v) in headers { head += "\(k): \(v)\r\n" }
        var d = Data((head + "\r\n").utf8)
        d.append(body)
        return d
    }
}

func mimeType(_ path: String) -> String {
    switch (path as NSString).pathExtension.lowercased() {
    case "html": return "text/html; charset=utf-8"
    case "js": return "text/javascript; charset=utf-8"
    case "css": return "text/css; charset=utf-8"
    case "json": return "application/json; charset=utf-8"
    case "csv", "txt": return "text/plain; charset=utf-8"
    case "png": return "image/png"
    case "jpg", "jpeg": return "image/jpeg"
    case "svg": return "image/svg+xml"
    case "webp": return "image/webp"
    case "ico": return "image/x-icon"
    case "woff2": return "font/woff2"
    default: return "application/octet-stream"
    }
}

/// 极简 HTTP/1.1 服务：一请求一连接，处理在并发队列上执行。
final class HTTPServer {
    let port: UInt16
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "companion.http", attributes: .concurrent)
    private let handler: (HTTPRequest) -> HTTPResponse
    static let maxBody = 24 << 20

    init(port: UInt16, handler: @escaping (HTTPRequest) -> HTTPResponse) {
        self.port = port
        self.handler = handler
    }

    func start(onState: @escaping (String) -> Void) throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let l = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        l.stateUpdateHandler = { st in
            switch st {
            case .ready: onState("ready")
            case .failed(let e): onState("failed: \(e)")
            default: break
            }
        }
        l.newConnectionHandler = { [weak self] c in self?.accept(c) }
        listener = l
        l.start(queue: queue)
    }

    func stop() { listener?.cancel() }

    private func accept(_ c: NWConnection) {
        #if TOTK_NS2
        guard HostControls.admit(c) else { c.cancel(); return }
        #endif
        c.start(queue: queue)
        var buffer = Data()
        func fail(_ r: HTTPResponse) { c.send(content: r.serialized(), completion: .contentProcessed { _ in c.cancel() }) }
        func receive() {
            c.receive(minimumIncompleteLength: 1, maximumLength: 1 << 16) { [weak self] data, _, done, err in
                guard let self else { c.cancel(); return }
                if let data { buffer.append(data) }
                if buffer.count > HTTPServer.maxBody + 65536 { fail(.error("请求过大", 413)); return }
                let parsed: HTTPRequest?
                do {
                    parsed = try self.parse(buffer, connection: c)
                } catch ParseError.tooLarge {
                    fail(.error("请求过大", 413)); return
                } catch {
                    fail(.error("请求头无效", 400)); return
                }
                if let req = parsed {
                    let resp = self.handler(req)
                    c.send(content: resp.serialized(), completion: .contentProcessed { _ in c.cancel() })
                    return
                }
                if done || err != nil { c.cancel(); return }
                receive()
            }
        }
        receive()
        queue.asyncAfter(deadline: .now() + 30) { if c.state != .cancelled { c.cancel() } }
    }

    private enum ParseError: Error { case malformed, tooLarge }

    private func parse(_ buffer: Data, connection: NWConnection) throws -> HTTPRequest? {
        guard let range = buffer.range(of: Data("\r\n\r\n".utf8)) else { return nil }
        let headText = String(decoding: buffer[buffer.startIndex..<range.lowerBound], as: UTF8.self)
        var lines = headText.components(separatedBy: "\r\n")
        guard !lines.isEmpty else { return nil }
        let first = lines.removeFirst().split(separator: " ")
        guard first.count >= 2 else { return nil }
        var req = HTTPRequest()
        req.method = String(first[0]).uppercased()
        for line in lines {
            guard let i = line.firstIndex(of: ":"), i != line.startIndex else { throw ParseError.malformed }
            let key = line[..<i].lowercased()
            guard !key.contains(where: { $0.isWhitespace }), key != "transfer-encoding",
                  key != "content-length" || req.headers[key] == nil else { throw ParseError.malformed }
            req.headers[key] = line[line.index(after: i)...].trimmingCharacters(in: CharacterSet(charactersIn: " \t"))
        }
        let raw = req.headers["content-length"] ?? "0"
        guard !raw.isEmpty, raw.utf8.allSatisfy({ (48...57).contains($0) }) else { throw ParseError.malformed }
        guard let length = Int(raw), length <= Self.maxBody else { throw ParseError.tooLarge }
        let bodyStart = range.upperBound
        guard buffer.count - (bodyStart - buffer.startIndex) >= length else { return nil }
        req.body = buffer[bodyStart..<(bodyStart + length)]
        let target = String(first[1])
        let comps = URLComponents(string: "http://x" + (target.hasPrefix("/") ? target : "/" + target))
        req.path = comps?.percentEncodedPath.removingPercentEncoding ?? "/"
        for item in comps?.queryItems ?? [] { req.query[item.name] = item.value ?? "" }
        if case let .hostPort(host, _) = connection.endpoint {
            var h = "\(host)"
            if let pct = h.firstIndex(of: "%") { h = String(h[..<pct]) }
            req.remote = h
        }
        return req
    }
}
