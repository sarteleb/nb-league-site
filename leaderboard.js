(function () {
  const LEAGUE_ID = "1365357949467230208";
  const API = "https://api.sleeper.app/v1";

  const tabs = document.querySelectorAll(".tab");
  const views = {
    brackets: document.getElementById("brackets-view"),
    leaderboards: document.getElementById("leaderboards-view"),
  };
  const noteEl = document.getElementById("leaderboard-note");

  const scoringFormats = {
    half: {
      label: "Half PPR",
      empty: "No half-PPR seasons in league history.",
    },
    ppr: {
      label: "PPR",
      empty: "No PPR seasons in league history.",
    },
    standard: {
      label: "Standard",
      empty: "No standard scoring seasons in league history.",
    },
  };

  const targets = {
    championships: {
      el: document.getElementById("championship-leaderboard"),
      status: document.getElementById("championship-status"),
      empty: "No championships have been decided yet.",
    },
    bestWeekHalf: {
      el: document.getElementById("best-week-half-leaderboard"),
      status: document.getElementById("best-week-half-status"),
      empty: scoringFormats.half.empty,
    },
    bestWeekPpr: {
      el: document.getElementById("best-week-ppr-leaderboard"),
      status: document.getElementById("best-week-ppr-status"),
      empty: scoringFormats.ppr.empty,
    },
    bestWeekStandard: {
      el: document.getElementById("best-week-standard-leaderboard"),
      status: document.getElementById("best-week-standard-status"),
      empty: scoringFormats.standard.empty,
    },
    toilet: {
      el: document.getElementById("toilet-leaderboard"),
      status: document.getElementById("toilet-lb-status"),
      empty: "No toilet bowl results are available yet.",
    },
  };

  let loaded = false;
  let loading = false;

  async function fetchJSON(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Sleeper API responded with ${response.status}`);
    }
    return response.json();
  }

  async function fetchOptional(url) {
    const response = await fetch(url);
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`Sleeper API responded with ${response.status}`);
    }
    return response.json();
  }

  async function fetchMatchups(leagueId, week) {
    const response = await fetch(`${API}/league/${leagueId}/matchups/${week}`);
    if (response.status === 404) {
      return [];
    }
    if (!response.ok) {
      throw new Error(`Sleeper API responded with ${response.status}`);
    }
    return response.json();
  }

  async function getSeasons() {
    const seasons = [];
    const seen = new Set();
    let leagueId = LEAGUE_ID;

    while (leagueId && leagueId !== "0" && !seen.has(leagueId)) {
      seen.add(leagueId);
      const league = await fetchJSON(`${API}/league/${leagueId}`);
      seasons.push(league);
      leagueId = league.previous_league_id;
    }

    return seasons;
  }

  function registerUsers(names, users) {
    (users || []).forEach((user) => {
      const team = (user.metadata && user.metadata.team_name) || "";
      const display = user.display_name || "";
      const existing = names.get(user.user_id);

      if (!existing) {
        names.set(user.user_id, { team, display });
        return;
      }

      if (!existing.team && team) {
        existing.team = team;
      }
      if (!existing.display && display) {
        existing.display = display;
      }
    });
  }

  function describeOwner(names, ownerId) {
    const entry = names.get(ownerId) || {};
    const team = entry.team || entry.display || "Unknown Team";
    const display = entry.display && entry.display !== team ? entry.display : "";
    return { team, display };
  }

  function finalWinner(bracket) {
    if (!Array.isArray(bracket)) {
      return null;
    }

    const finals = bracket.filter((matchup) => matchup.p === 1);
    if (finals.length === 0) {
      return null;
    }

    const final = finals.reduce(
      (best, matchup) => (matchup.r > best.r ? matchup : best),
      finals[0]
    );

    return typeof final.w === "number" ? final.w : null;
  }

  function addResult(map, rosterId, ownerFor, season) {
    if (typeof rosterId !== "number") {
      return;
    }

    const owner = ownerFor(rosterId);
    if (!owner) {
      return;
    }

    if (!map.has(owner)) {
      map.set(owner, []);
    }
    map.get(owner).push(season);
  }

  function regularSeasonWeeks(league) {
    const start =
      (league.settings && league.settings.playoff_week_start) || 14;
    const weeks = [];
    for (let week = 1; week < start; week += 1) {
      weeks.push(week);
    }
    return weeks;
  }

  function scoringFormat(league) {
    const rec =
      league.scoring_settings && typeof league.scoring_settings.rec === "number"
        ? league.scoring_settings.rec
        : 0;

    if (rec >= 1) {
      return "ppr";
    }
    if (rec > 0) {
      return "half";
    }
    return "standard";
  }

  async function computeLeaderboards() {
    const seasons = await getSeasons();
    const names = new Map();
    const championships = new Map();
    const toilet = new Map();
    const bestWeek = { half: new Map(), ppr: new Map(), standard: new Map() };

    for (const league of seasons) {
      const leagueId = league.league_id;
      const format = scoringFormat(league);
      const formatBest = bestWeek[format];
      const [users, rosters, winnersBracket, losersBracket] = await Promise.all([
        fetchJSON(`${API}/league/${leagueId}/users`),
        fetchJSON(`${API}/league/${leagueId}/rosters`),
        fetchOptional(`${API}/league/${leagueId}/winners_bracket`),
        fetchOptional(`${API}/league/${leagueId}/losers_bracket`),
      ]);

      registerUsers(names, users);

      const ownerByRoster = new Map();
      (rosters || []).forEach((roster) => {
        ownerByRoster.set(roster.roster_id, roster.owner_id);
      });
      const ownerFor = (rosterId) => ownerByRoster.get(rosterId);

      addResult(championships, finalWinner(winnersBracket), ownerFor, league.season);
      addResult(toilet, finalWinner(losersBracket), ownerFor, league.season);

      const weeks = regularSeasonWeeks(league);
      const matchupsByWeek = await Promise.all(
        weeks.map((week) => fetchMatchups(leagueId, week))
      );

      matchupsByWeek.forEach((matchups, index) => {
        (matchups || []).forEach((matchup) => {
          if (typeof matchup.points !== "number" || matchup.points <= 0) {
            return;
          }

          const owner = ownerFor(matchup.roster_id);
          if (!owner) {
            return;
          }

          const current = formatBest.get(owner);
          if (!current || matchup.points > current.points) {
            formatBest.set(owner, {
              points: matchup.points,
              season: league.season,
              week: weeks[index],
            });
          }
        });
      });
    }

    return { seasons, names, championships, toilet, bestWeek };
  }

  function compareOwners(names, a, b) {
    return describeOwner(names, a).team.localeCompare(
      describeOwner(names, b).team
    );
  }

  function countRows(map, names) {
    return [...map.entries()]
      .map(([owner, seasons]) => ({
        owner,
        seasons,
        count: seasons.length,
      }))
      .sort(
        (a, b) => b.count - a.count || compareOwners(names, a.owner, b.owner)
      );
  }

  function bestWeekRows(map, names) {
    return [...map.entries()]
      .map(([owner, stat]) => ({ owner, ...stat }))
      .sort(
        (a, b) => b.points - a.points || compareOwners(names, a.owner, b.owner)
      );
  }

  function fillTeam(td, names, ownerId) {
    const owner = describeOwner(names, ownerId);
    td.textContent = owner.team;

    if (owner.display) {
      const span = document.createElement("span");
      span.className = "owner";
      span.textContent = ` ${owner.display}`;
      td.appendChild(span);
    }
  }

  function renderTable(config, rows, columns) {
    config.el.innerHTML = "";

    if (rows.length === 0) {
      config.status.textContent = config.empty;
      return;
    }

    const table = document.createElement("table");
    table.className = "lb";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    columns.forEach((column) => {
      const th = document.createElement("th");
      th.textContent = column.label;
      if (column.className) {
        th.className = column.className;
      }
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    rows.forEach((row, index) => {
      const tr = document.createElement("tr");
      columns.forEach((column) => {
        const td = document.createElement("td");
        if (column.className) {
          td.className = column.className;
        }
        column.render(td, row, index);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);

    config.el.appendChild(table);
    config.status.textContent = "";
  }

  function renderCountTable(config, rows, names, countLabel) {
    renderTable(config, rows, [
      {
        label: "#",
        className: "rank",
        render: (td, row, index) => {
          td.textContent = String(index + 1);
        },
      },
      {
        label: "Team",
        render: (td, row) => {
          fillTeam(td, names, row.owner);
        },
      },
      {
        label: countLabel,
        className: "count",
        render: (td, row) => {
          td.textContent = String(row.count);
        },
      },
      {
        label: "Seasons",
        className: "detail",
        render: (td, row) => {
          td.textContent = row.seasons.join(", ");
        },
      },
    ]);
  }

  function renderBestWeekTable(config, rows, names) {
    renderTable(config, rows, [
      {
        label: "#",
        className: "rank",
        render: (td, row, index) => {
          td.textContent = String(index + 1);
        },
      },
      {
        label: "Team",
        render: (td, row) => {
          fillTeam(td, names, row.owner);
        },
      },
      {
        label: "Points",
        className: "score",
        render: (td, row) => {
          td.textContent = row.points.toFixed(2);
        },
      },
      {
        label: "When",
        className: "detail",
        render: (td, row) => {
          td.textContent = `${row.season} · Week ${row.week}`;
        },
      },
    ]);
  }

  function renderAll(data) {
    const { names, championships, toilet, bestWeek } = data;

    renderCountTable(
      targets.championships,
      countRows(championships, names),
      names,
      "Titles"
    );
    renderBestWeekTable(
      targets.bestWeekHalf,
      bestWeekRows(bestWeek.half, names),
      names
    );
    renderBestWeekTable(
      targets.bestWeekPpr,
      bestWeekRows(bestWeek.ppr, names),
      names
    );
    renderBestWeekTable(
      targets.bestWeekStandard,
      bestWeekRows(bestWeek.standard, names),
      names
    );
    renderCountTable(targets.toilet, countRows(toilet, names), names, "Wins");
  }

  function setStatuses(message) {
    Object.values(targets).forEach((target) => {
      target.el.innerHTML = "";
      target.status.textContent = message;
    });
  }

  async function loadLeaderboards() {
    if (loaded || loading) {
      return;
    }

    loading = true;
    setStatuses("Loading leaderboards...");

    try {
      const data = await computeLeaderboards();
      renderAll(data);

      const { seasons } = data;
      if (seasons.length) {
        const newest = seasons[0].season;
        const oldest = seasons[seasons.length - 1].season;
        noteEl.textContent = `Across ${seasons.length} seasons (${oldest}–${newest}). Scoring leaderboards use regular season weeks only and are split by reception scoring.`;
      }

      loaded = true;
    } catch (error) {
      setStatuses(`Could not load leaderboards: ${error.message}`);
      console.error(error);
    } finally {
      loading = false;
    }
  }

  function showView(name) {
    Object.entries(views).forEach(([key, el]) => {
      if (el) {
        el.hidden = key !== name;
      }
    });

    tabs.forEach((tab) => {
      const active = tab.dataset.view === name;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });

    if (name === "leaderboards") {
      loadLeaderboards();
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => showView(tab.dataset.view));
  });

  if (location.hash === "#leaderboards") {
    showView("leaderboards");
  }
})();
