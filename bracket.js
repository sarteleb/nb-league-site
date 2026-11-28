(function () {
  const LEAGUE_ID = "1365357949467230208";
  const BASE_URL = `https://api.sleeper.app/v1/league/${LEAGUE_ID}`;

  const PLACEMENT_LABELS = {
    1: "Championship",
    3: "3rd Place",
    5: "5th Place",
    7: "7th Place",
  };

  const bracketEl = document.getElementById("bracket");
  const statusEl = document.getElementById("bracket-status");

  async function getJSON(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Sleeper API responded with ${response.status}`);
    }
    return response.json();
  }

  function buildTeamLookup(users, rosters) {
    const ownerByRoster = new Map();
    rosters.forEach((roster) => {
      ownerByRoster.set(roster.roster_id, roster.owner_id);
    });

    const teamByOwner = new Map();
    users.forEach((user) => {
      const teamName = user.metadata && user.metadata.team_name;
      teamByOwner.set(user.user_id, teamName || user.display_name || "Unknown Team");
    });

    return (rosterId) => teamByOwner.get(ownerByRoster.get(rosterId)) || `Team ${rosterId}`;
  }

  function describeTeam(side, from, lookup) {
    if (typeof side === "number") {
      return { text: lookup(side), rosterId: side, tbd: false };
    }

    if (from && typeof from === "object") {
      const isWinner = "w" in from;
      const match = isWinner ? from.w : from.l;
      return {
        text: `${isWinner ? "Winner" : "Loser"} of Match ${match}`,
        rosterId: null,
        tbd: true,
      };
    }

    return { text: "TBD", rosterId: null, tbd: true };
  }

  function createTeamRow(team, winnerId) {
    const row = document.createElement("div");
    row.className = "team";
    if (team.tbd) {
      row.classList.add("is-tbd");
    }
    if (team.rosterId !== null && team.rosterId === winnerId) {
      row.classList.add("is-winner");
    }
    row.textContent = team.text;
    return row;
  }

  function createMatchup(matchup, lookup) {
    const card = document.createElement("div");
    card.className = "matchup";

    const header = document.createElement("div");
    header.className = "matchup-label";
    header.textContent = PLACEMENT_LABELS[matchup.p] || `Match ${matchup.m}`;
    card.appendChild(header);

    const teamOne = describeTeam(matchup.t1, matchup.t1_from, lookup);
    const teamTwo = describeTeam(matchup.t2, matchup.t2_from, lookup);
    card.appendChild(createTeamRow(teamOne, matchup.w));
    card.appendChild(createTeamRow(teamTwo, matchup.w));

    return card;
  }

  function renderBracket(bracket, lookup) {
    bracketEl.innerHTML = "";

    const rounds = new Map();
    bracket.forEach((matchup) => {
      if (!rounds.has(matchup.r)) {
        rounds.set(matchup.r, []);
      }
      rounds.get(matchup.r).push(matchup);
    });

    [...rounds.keys()]
      .sort((a, b) => a - b)
      .forEach((roundNumber) => {
        const column = document.createElement("div");
        column.className = "round";

        const title = document.createElement("h3");
        title.textContent = `Round ${roundNumber}`;
        column.appendChild(title);

        rounds
          .get(roundNumber)
          .sort((a, b) => a.m - b.m)
          .forEach((matchup) => {
            column.appendChild(createMatchup(matchup, lookup));
          });

        bracketEl.appendChild(column);
      });
  }

  async function loadBracket() {
    try {
      const response = await fetch(`${BASE_URL}/winners_bracket`);
      if (response.status === 404) {
        statusEl.textContent = "No playoff bracket is available yet.";
        return;
      }
      if (!response.ok) {
        throw new Error(`Sleeper API responded with ${response.status}`);
      }

      const bracket = await response.json();
      if (!Array.isArray(bracket) || bracket.length === 0) {
        statusEl.textContent = "No playoff bracket is available yet.";
        return;
      }

      const [users, rosters] = await Promise.all([
        getJSON(`${BASE_URL}/users`),
        getJSON(`${BASE_URL}/rosters`),
      ]);

      renderBracket(bracket, buildTeamLookup(users, rosters));
      statusEl.textContent = "";
    } catch (error) {
      statusEl.textContent = `Could not load bracket: ${error.message}`;
      console.error(error);
    }
  }

  loadBracket();
})();
