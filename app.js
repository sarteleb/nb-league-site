const LEAGUE_ID = "1365357949467230208";
const LEAGUE_URL = `https://api.sleeper.app/v1/league/1365357949467230208`;

const nameEl = document.getElementById("league-name");
const statusEl = document.getElementById("status");

async function loadLeague() {
  if (!LEAGUE_ID || LEAGUE_ID === "1365357949467230208") {
    nameEl.textContent = "League name unavailable";
    statusEl.textContent = "Set LEAGUE_ID in app.js to your Sleeper league ID.";
    return;
  }

  try {
    const response = await fetch(LEAGUE_URL);
    if (!response.ok) {
      throw new Error(`Sleeper API responded with ${response.status}`);
    }

    const league = await response.json();
    if (!league || !league.name) {
      throw new Error("League not found");
    }

    nameEl.textContent = league.name;
    statusEl.textContent = "";
  } catch (error) {
    nameEl.textContent = "League name unavailable";
    statusEl.textContent = `Could not load league: ${error.message}`;
    console.error(error);
  }
}

loadLeague();
