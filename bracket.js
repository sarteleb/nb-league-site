(function () {
  const LEAGUE_ID = "1365357949467230208";
  const BASE_URL = `https://api.sleeper.app/v1/league/${LEAGUE_ID}`;

  const PLAYOFF_LABELS = {
    1: "Championship",
    3: "3rd Place",
    5: "5th Place",
    7: "7th Place",
  };

  const CONSOLATION_LABELS = {
    1: "Consolation Championship",
    3: "Consolation 3rd Place",
    5: "Consolation 5th Place",
    7: "Consolation 7th Place",
  };

  const BRACKETS = [
    {
      url: `${BASE_URL}/winners_bracket`,
      el: document.getElementById("bracket"),
      statusEl: document.getElementById("bracket-status"),
      labels: PLAYOFF_LABELS,
      emptyMessage: "No playoff bracket is available yet.",
    },
    {
      url: `${BASE_URL}/losers_bracket`,
      el: document.getElementById("toilet-bracket"),
      statusEl: document.getElementById("toilet-status"),
      labels: CONSOLATION_LABELS,
      emptyMessage: "No consolation bracket is available yet.",
    },
  ];

  const FIVE_SIX = {
    el: document.getElementById("five-six-bracket"),
    statusEl: document.getElementById("five-six-status"),
    emptyMessage: "5/6 matchup teams are not set yet.",
  };

  async function getJSON(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Sleeper API responded with ${response.status}`);
    }
    return response.json();
  }

  async function getBracket(url) {
    const response = await fetch(url);
    if (response.status === 404) {
      return null;
    }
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

  function createMatchup(matchup, lookup, labels) {
    const card = document.createElement("div");
    card.className = "matchup";

    const header = document.createElement("div");
    header.className = "matchup-label";
    header.textContent = labels[matchup.p] || `Match ${matchup.m}`;
    card.appendChild(header);

    const teamOne = describeTeam(matchup.t1, matchup.t1_from, lookup);
    const teamTwo = describeTeam(matchup.t2, matchup.t2_from, lookup);
    card.appendChild(createTeamRow(teamOne, matchup.w));
    card.appendChild(createTeamRow(teamTwo, matchup.w));

    return card;
  }

  function renderBracket(bracket, lookup, target, labels) {
    target.innerHTML = "";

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
            column.appendChild(createMatchup(matchup, lookup, labels));
          });

        target.appendChild(column);
      });
  }

  function loadBracket(config, lookup, bracket) {
    if (!Array.isArray(bracket) || bracket.length === 0) {
      config.el.innerHTML = "";
      config.statusEl.textContent = config.emptyMessage;
      return;
    }

    renderBracket(bracket, lookup, config.el, config.labels);
    config.statusEl.textContent = "";
  }

  function collectRosterIds(bracket) {
    const ids = new Set();
    if (!Array.isArray(bracket)) {
      return ids;
    }
    bracket.forEach((matchup) => {
      if (typeof matchup.t1 === "number") {
        ids.add(matchup.t1);
      }
      if (typeof matchup.t2 === "number") {
        ids.add(matchup.t2);
      }
    });
    return ids;
  }

  function renderFiveSix(rosters, winnersBracket, losersBracket, lookup) {
    const used = collectRosterIds(winnersBracket);
    collectRosterIds(losersBracket).forEach((id) => used.add(id));

    const leftovers = rosters
      .map((roster) => roster.roster_id)
      .filter((rosterId) => !used.has(rosterId))
      .sort((a, b) => a - b);

    if (leftovers.length !== 2) {
      FIVE_SIX.el.innerHTML = "";
      FIVE_SIX.statusEl.textContent = FIVE_SIX.emptyMessage;
      return;
    }

    const card = document.createElement("div");
    card.className = "matchup";

    const header = document.createElement("div");
    header.className = "matchup-label";
    header.textContent = "5/6 Matchup";
    card.appendChild(header);

    leftovers.forEach((rosterId) => {
      card.appendChild(
        createTeamRow({ text: lookup(rosterId), rosterId, tbd: false }, null)
      );
    });

    FIVE_SIX.el.innerHTML = "";
    FIVE_SIX.el.appendChild(card);
    FIVE_SIX.statusEl.textContent = "";
  }

  async function loadBrackets() {
    try {
      const [users, rosters, winnersBracket, losersBracket] = await Promise.all([
        getJSON(`${BASE_URL}/users`),
        getJSON(`${BASE_URL}/rosters`),
        getBracket(BRACKETS[0].url),
        getBracket(BRACKETS[1].url),
      ]);

      const lookup = buildTeamLookup(users, rosters);
      await Promise.all([
        loadBracket(BRACKETS[0], lookup, winnersBracket),
        loadBracket(BRACKETS[1], lookup, losersBracket),
      ]);
      renderFiveSix(rosters, winnersBracket, losersBracket, lookup);
    } catch (error) {
      BRACKETS.forEach((config) => {
        config.el.innerHTML = "";
        config.statusEl.textContent = `Could not load bracket: ${error.message}`;
      });
      FIVE_SIX.el.innerHTML = "";
      FIVE_SIX.statusEl.textContent = `Could not load matchup: ${error.message}`;
      console.error(error);
    }
  }

  loadBrackets();
})();
