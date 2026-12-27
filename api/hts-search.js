module.exports = async function handler(req, res) {
  const keyword = String((req.query && req.query.keyword) || "").trim();
  if (keyword.length < 2) {
    return res.status(400).json({ error: "Provide at least 2 characters in ?keyword=" });
  }

  try {
    const url = `https://hts.usitc.gov/reststop/search?keyword=${encodeURIComponent(keyword)}`;
    const upstream = await fetch(url, { headers: { Accept: "application/json" } });
    if (!upstream.ok) {
      return res.status(502).json({ error: `USITC returned ${upstream.status}` });
    }
    const raw = await upstream.json();
    const results = (Array.isArray(raw) ? raw : []).slice(0, 25).map((r) => ({
      htsno: r.htsno || "",
      description: r.description || "",
      general: r.general || "—",
      special: r.special || "—",
      other: r.other || "—",
    }));

    res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=3600");
    return res.status(200).json({ keyword, count: results.length, results });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to reach USITC HTS API" });
  }
};
