addEventListener("fetch", event => {
  event.respondWith(handleRequest(event.request))
})

async function handleRequest(request) {
  const results = []

  // --- 1. Playtest Portal ---
  try {
    const portalHTML = await fetch("https://api.allorigins.win/raw?url=" + encodeURIComponent("https://www.playtestportal.com/home/"))
      .then(r => r.text())

    const parser = new DOMParser()
    const doc = parser.parseFromString(portalHTML, "text/html")

    doc.querySelectorAll(".playtest-card").forEach(card => {
      const name = card.querySelector("h3")?.innerText?.trim()
      const link = card.querySelector("a[href*='steampowered.com']")?.href
      if (!name || !link) return
      let status = "upcoming"
      const text = card.innerText.toLowerCase()
      if (text.includes("join")) status = "available"
      else if (text.includes("request")) status = "request access"
      results.push({ name, link, status })
    })
  } catch (e) {
    console.log("Playtest Portal fetch failed", e)
  }

  // --- 2. Steam Curator RSS ---
  try {
    const rssText = await fetch("https://api.allorigins.win/raw?url=" + encodeURIComponent("https://store.steampowered.com/curator/39921923-pcgameit-playtest/rss/"))
      .then(r => r.text())
    const rssDoc = new DOMParser().parseFromString(rssText, "text/xml")
    rssDoc.querySelectorAll("item").forEach(item => {
      const name = item.querySelector("title")?.textContent?.trim()
      const link = item.querySelector("link")?.textContent?.trim()
      if (!name || !link) return
      results.push({ name, link, status: "request access" })
    })
  } catch (e) {
    console.log("Steam Curator RSS fetch failed", e)
  }

  // --- 3. Steam Tracker Playtests ---
  try {
    const trackerHTML = await fetch("https://api.allorigins.win/raw?url=" + encodeURIComponent("https://steam-tracker.com/apps/playtest"))
      .then(r => r.text())
    const doc2 = new DOMParser().parseFromString(trackerHTML, "text/html")
    doc2.querySelectorAll("table tbody tr").forEach(row => {
      const tds = row.querySelectorAll("td")
      if (!tds.length) return
      const name = tds[1]?.innerText?.trim()
      const link = tds[1]?.querySelector("a")?.href
      if (!name || !link) return
      results.push({ name, link, status: "available" })
    })
  } catch (e) {
    console.log("Steam Tracker fetch failed", e)
  }

  // --- Deduplicate by Steam AppID ---
  const seen = new Set()
  const deduped = results.filter(g => {
    const match = g.link.match(/app\/(\d+)/)
    if (!match) return false
    if (seen.has(match[1])) return false
    seen.add(match[1])
    return true
  })

  return new Response(JSON.stringify(deduped), {
    headers: { "Content-Type": "application/json" }
  })
}
