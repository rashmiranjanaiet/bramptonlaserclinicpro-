const COMPACT_MBPS = 5;

export function preferCompact(connection, entry) {
    if (connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType)) {
        return true;
    }

    const reported = connection?.downlink;
    if (reported > 0 && reported <= COMPACT_MBPS) return true;

    // Estimate throughput from the entry script, without a speed-test request.
    // Ignore cached and tiny responses that cannot give a useful estimate.
    if (entry?.transferSize > 0 && entry.encodedBodySize >= 32768 && entry.responseEnd > entry.responseStart) {
        const mbps = entry.encodedBodySize * 8 / (entry.responseEnd - entry.responseStart) / 1000;
        return mbps <= COMPACT_MBPS;
    }

    // If no speed information is available, keep the initial transfer small.
    return !(reported > COMPACT_MBPS);
}
