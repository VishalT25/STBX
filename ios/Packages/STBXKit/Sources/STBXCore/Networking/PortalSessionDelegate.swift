import Foundation
import os

/// Handles self-signed TLS challenges scoped strictly to user-configured portal hosts
/// and redirected CDN edge hosts. (URLSession already carries custom headers across redirects.)
public final class PortalSessionDelegate: NSObject, URLSessionTaskDelegate, URLSessionDelegate, @unchecked Sendable {
    private let trustedHosts = OSAllocatedUnfairLock<Set<String>>(initialState: [])
    private let allowUntrustedTLS = OSAllocatedUnfairLock<Bool>(initialState: false)

    public override init() {
        super.init()
    }

    public func setAllowUntrustedTLS(_ allowed: Bool) {
        allowUntrustedTLS.withLock { $0 = allowed }
    }

    public func allowHost(_ host: String?) {
        guard let host, !host.isEmpty else { return }
        trustedHosts.withLock { _ = $0.insert(host.lowercased()) }
    }

    public func urlSession(
        _ session: URLSession,
        didReceive challenge: URLAuthenticationChallenge,
        completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void
    ) {
        handleChallenge(challenge, completionHandler: completionHandler)
    }

    public func urlSession(
        _ session: URLSession,
        task: URLSessionTask,
        didReceive challenge: URLAuthenticationChallenge,
        completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void
    ) {
        handleChallenge(challenge, completionHandler: completionHandler)
    }

    public func urlSession(
        _ session: URLSession,
        task: URLSessionTask,
        willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest,
        completionHandler: @escaping (URLRequest?) -> Void
    ) {
        if let host = request.url?.host {
            allowHost(host)
        }
        completionHandler(request)
    }

    private func handleChallenge(
        _ challenge: URLAuthenticationChallenge,
        completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void
    ) {
        guard challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let trust = challenge.protectionSpace.serverTrust else {
            completionHandler(.performDefaultHandling, nil)
            return
        }

        let host = challenge.protectionSpace.host.lowercased()
        let allowed = allowUntrustedTLS.withLock { $0 }
        let isTrustedHost = trustedHosts.withLock { $0.contains(host) }

        if allowed && isTrustedHost {
            completionHandler(.useCredential, URLCredential(trust: trust))
        } else {
            completionHandler(.performDefaultHandling, nil)
        }
    }
}
