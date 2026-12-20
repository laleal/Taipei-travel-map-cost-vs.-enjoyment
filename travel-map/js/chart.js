// chart.js: the cost-vs-enjoyment chart (D3), with its colour legend.
// main.js calls drawChart(allPlaces, places) after every change and when the page is resized.
// The chart is redrawn from scratch each time: simple, and fast enough for hundreds of places.

const DOT_RADIUS = 7;
const chartElement = document.getElementById("chart");
const tooltip = d3.select("#tooltip");
// SVG styling is also set as attributes/inline styles, so image export doesn't depend on the stylesheet
const CHART_FONT = 'system-ui, -apple-system, "Segoe UI", "Noto Sans TC", sans-serif';

// The chart is also exported as a PNG, so its colours are set inline as well as in CSS.
function chartColors() {
  const dark = Theme.current === "dark";
  return {
    text: dark ? "#d7e0ea" : "#1f2328",
    axis: dark ? "#aebccb" : "#444444",
    grid: dark ? "#2b3440" : "#e8eaed",
    surface: Theme.background(),
    strong: Theme.strongInk(),
    label: dark ? "#d7e0ea" : "#333333",
    empty: dark ? "#8796a5" : "#888888",
    thresholdText: dark ? "#6ed6a3" : "#23784a"
  };
}

function styleChartText(selection, { fill = chartColors().text, size = 12, weight = null } = {}) {
  selection
    .style("font-family", CHART_FONT)
    .style("font-size", `${size}px`)
    .attr("fill", fill);
  if (weight != null) selection.style("font-weight", weight);
  return selection;
}

function drawChart(allPlaces, visible) {
  const C = chartColors();
  // "Top N" focuses the chart only: the first N places in the list's current sort order
  const shown = state.chartTopN > 0
    ? sortedPlaces(visible).slice(0, state.chartTopN) // list.js
    : visible;
  drawChartLegend(shown);

  const width = chartElement.clientWidth;
  const height = Math.round(Math.max(320, Math.min(440, width * 0.5)));
  const margin = { top: 16, right: 18, bottom: 52, left: 52 };
  const plotRight = width - margin.right;
  const plotBottom = height - margin.bottom;
  const small = width < 520;

  // Scales use ALL places, so the axes stay put while you filter.
  // A little padding keeps dots off the axes.
  const maxPrice = d3.max(allPlaces, d => d.cost_twd) || 100;
  const x = d3.scaleLinear()
    .domain([-maxPrice * 0.04, maxPrice * 1.04])
    .range([margin.left, plotRight]);
  const y = d3.scaleLinear()
    .domain([0.5, 5.5]) // enjoyment goes from 1 to 5
    .range([plotBottom, margin.top]);

  // Start from an empty chart
  chartElement.replaceChildren();
  tooltip.style("opacity", 0);

  const svg = d3.select(chartElement)
    .append("svg")
    .attr("width", width)
    .attr("height", height)
    .attr("role", "img")
    .attr("aria-label", t("chart.ariaChart"));

  // The "enjoyable" zone: everything on or above your enjoyment rule
  const rule = svg.append("g").attr("class", "threshold");
  rule.append("rect")
    .attr("x", margin.left)
    .attr("y", margin.top)
    .attr("width", plotRight - margin.left)
    .attr("height", Math.max(0, y(state.enjoyableMin) - margin.top))
    .attr("fill", "#2a9d5c")
    .attr("fill-opacity", 0.06);
  rule.append("line")
    .attr("x1", margin.left)
    .attr("x2", plotRight)
    .attr("y1", y(state.enjoyableMin))
    .attr("y2", y(state.enjoyableMin))
    .attr("stroke", "#2a9d5c")
    .attr("stroke-width", 1.5)
    .attr("stroke-dasharray", "6 4");
  const ruleLabel = rule.append("text")
    .attr("x", plotRight - 4)
    .attr("y", y(state.enjoyableMin) + 15)
    .attr("text-anchor", "end")
    .attr("fill", C.thresholdText)
    .attr("font-weight", 600)
    .style("font-family", CHART_FONT)
    .style("font-size", "12px")
    .text(t("chart.enjoyableRule", { value: enjoymentText(state.enjoyableMin) }));

  // Light horizontal grid lines at 1–5
  svg.append("g")
    .attr("class", "grid")
    .selectAll("line")
    .data([1, 2, 3, 4, 5])
    .join("line")
    .attr("x1", margin.left)
    .attr("x2", plotRight)
    .attr("y1", d => y(d))
    .attr("y2", d => y(d))
    .attr("stroke", C.grid)
    .attr("stroke-width", 1);

  // Axes
  const xAxis = svg.append("g")
    .attr("transform", `translate(0,${plotBottom})`)
    .attr("color", C.text)
    .call(d3.axisBottom(x).ticks(small ? 4 : 8).tickFormat(d => `NT$${d3.format(",")(d)}`));
  styleChartText(xAxis.selectAll(".tick text"), { fill: C.text });

  const yAxis = svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .attr("color", C.text)
    .call(d3.axisLeft(y).tickValues([1, 2, 3, 4, 5]).tickFormat(d3.format("d")));
  styleChartText(yAxis.selectAll(".tick text"), { fill: C.text });

  // Axis titles
  svg.append("text")
    .attr("class", "axis-title")
    .attr("x", (margin.left + plotRight) / 2)
    .attr("y", height - 10)
    .attr("text-anchor", "middle")
    .attr("fill", C.axis)
    .style("font-family", CHART_FONT)
    .style("font-size", "13px")
    .text(t("chart.xAxis"));

  svg.append("text")
    .attr("class", "axis-title")
    .attr("transform", `translate(14,${(margin.top + plotBottom) / 2}) rotate(-90)`)
    .attr("text-anchor", "middle")
    .attr("fill", C.axis)
    .style("font-family", CHART_FONT)
    .style("font-size", "13px")
    .text(t("chart.yAxis"));

  // Space that place names must not cover (filled in as things are drawn)
  const taken = [boxOf(ruleLabel.node())];

  drawCheapMarks(svg, x, plotBottom, taken);

  if (shown.length === 0) {
    svg.append("text")
      .attr("class", "empty")
      .attr("x", (margin.left + plotRight) / 2)
      .attr("y", (margin.top + plotBottom) / 2)
      .attr("text-anchor", "middle")
      .attr("fill", C.empty)
      .style("font-family", CHART_FONT)
      .style("font-size", "14px")
      .text(allPlaces.length === 0 ? t("chart.emptyNoPlaces") : t("chart.emptyNoMatch"));
    return;
  }

  // Dots that would overlap (same enjoyment, similar cost) are nudged sideways so none hide
  const spread = spreadDots(shown, x, margin.left + DOT_RADIUS + 2);
  const dotX = d => spread.get(d.id);

  // Dots; the selected one is drawn last so it sits on top
  const selectedId = state.selectedId;
  const ordered = [...shown].sort((a, b) => (a.id === selectedId) - (b.id === selectedId));

  svg.append("g")
    .attr("class", "dots")
    .selectAll("circle")
    .data(ordered)
    .join("circle")
    .attr("data-id", d => d.id)
    .classed("is-selected", d => d.id === selectedId)
    .attr("cx", dotX)
    .attr("cy", d => y(d.enjoyment))
    .attr("r", d => (d.id === selectedId ? DOT_RADIUS + 2 : DOT_RADIUS))
    .attr("fill", d => colorOf(d)) // main.js
    .attr("stroke", d => (d.id === selectedId ? C.strong : C.surface))
    .attr("stroke-width", d => (d.id === selectedId ? 3 : 1.5))
    .attr("fill-opacity", 0.92)
    .on("mouseenter", (event, d) => {
      tooltip.style("opacity", 1).html(describePlace(d, { links: false })); // shared.js
      moveTooltip(event);
      setHover(d.id); // main.js
    })
    .on("mousemove", event => moveTooltip(event))
    .on("mouseleave", () => {
      tooltip.style("opacity", 0);
      setHover(null);
    })
    .on("click", (event, d) => selectPlace(d.id, "chart")); // main.js

  drawLabels(svg, shown, dotX, y, { left: margin.left, right: width, top: 0, bottom: plotBottom }, taken, C);
}

// Horizontal position of each dot. Within each enjoyment row, dots that would overlap are put
// side by side in a small cluster, centred on their real costs (and kept right of the axis).
function spreadDots(places, x, minX) {
  const positions = new Map();
  const step = DOT_RADIUS * 2 + 2; // centre-to-centre distance of touching dots

  for (const row of d3.group(places, d => d.enjoyment).values()) {
    const dots = row
      .map(d => ({ id: d.id, x: x(d.cost_twd), name: d.name }))
      .sort((a, b) => a.x - b.x || a.name.localeCompare(b.name));

    // Go left to right; whenever a dot overlaps the cluster before it, merge them
    // and re-centre the merged cluster on the real positions of its dots
    const clusters = [];
    for (const dot of dots) {
      clusters.push({ items: [dot], start: dot.x });
      while (clusters.length > 1) {
        const current = clusters[clusters.length - 1];
        const previous = clusters[clusters.length - 2];
        if (previous.start + previous.items.length * step <= current.start) break;
        previous.items.push(...current.items);
        previous.start = d3.mean(previous.items, (d, i) => d.x - i * step);
        clusters.pop();
      }
    }

    // Place the clusters, never left of the axis and never on top of the cluster before
    let nextFree = minX;
    for (const cluster of clusters) {
      let position = Math.max(cluster.start, nextFree);
      for (const dot of cluster.items) {
        positions.set(dot.id, position);
        position += step;
      }
      nextFree = position;
    }
  }
  return positions;
}

// One small triangle per category on the cost axis, at that category's "cheap" limit.
// Hover over a triangle to see which category it is.
function drawCheapMarks(svg, x, axisY, taken) {
  const layer = svg.append("g").attr("class", "cheap-marks");
  const stacked = new Map(); // categories with the same limit are stacked upwards

  for (const category of categories) { // main.js
    if (!state.categories.has(category)) continue;
    const limit = cheapLimitFor(category); // main.js
    const level = stacked.get(limit) || 0;
    stacked.set(limit, level + 1);

    const cx = x(limit);
    const tip = axisY - 2 - level * 9; // the triangle's point touches the axis
    layer.append("path")
      .attr("d", `M${cx - 5},${tip - 8}L${cx + 5},${tip - 8}L${cx},${tip}Z`)
      .attr("fill", categoryColor(category)) // main.js
      .attr("stroke", chartColors().surface)
      .attr("stroke-width", 1)
      .append("title")
      .text(t("chart.cheapMark", { category, price: formatCost(limit) }));
    taken.push({ x: cx - 5, y: tip - 8, width: 10, height: 8 });
  }
}

// Put each place's name next to its dot: right, left, above or below,
// whichever fits first without covering another name, a dot or a triangle. Names that don't fit are skipped.
// Names above or below start (or end) right at their dot, so it's clear which dot they belong to.
// `dotX(d)` is a dot's horizontal position (from spreadDots), `y` the enjoyment scale.
function drawLabels(svg, places, dotX, y, area, taken, C) {
  const layer = svg.append("g").attr("class", "labels");
  const gap = DOT_RADIUS + 4;
  const spots = [
    { dx: gap, dy: 0, anchor: "start" },                  // right of the dot
    { dx: -gap, dy: 0, anchor: "end" },                   // left
    { dx: -DOT_RADIUS, dy: -(gap + 4), anchor: "start" }, // above, running right
    { dx: DOT_RADIUS, dy: -(gap + 4), anchor: "end" },    // above, running left
    { dx: -DOT_RADIUS, dy: gap + 4, anchor: "start" },    // below, running right
    { dx: DOT_RADIUS, dy: gap + 4, anchor: "end" }        // below, running left
  ];

  for (const d of places) {
    taken.push({ x: dotX(d) - DOT_RADIUS, y: y(d.enjoyment) - DOT_RADIUS, width: DOT_RADIUS * 2, height: DOT_RADIUS * 2 });
  }

  // The selected place gets first pick of the space, then the most enjoyable ones
  const order = [...places].sort((a, b) =>
    (b.id === state.selectedId) - (a.id === state.selectedId) || b.enjoyment - a.enjoyment);

  for (const d of order) {
    const selected = d.id === state.selectedId;
    const label = layer.append("text")
      .attr("dominant-baseline", "middle")
      .attr("fill", selected ? C.strong : C.label)
      .attr("font-weight", selected ? 700 : 400)
      .attr("stroke", C.surface)
      .attr("stroke-width", 3)
      .attr("stroke-linejoin", "round")
      .style("font-family", CHART_FONT)
      .style("font-size", "12px")
      .style("paint-order", "stroke")
      .classed("is-selected", selected)
      .text(d.name);

    const placed = spots.some(spot => {
      label
        .attr("x", dotX(d) + spot.dx)
        .attr("y", y(d.enjoyment) + spot.dy)
        .attr("text-anchor", spot.anchor);

      const box = boxOf(label.node());
      const inside = box.x >= area.left + 2 && box.x + box.width <= area.right - 2 &&
                     box.y >= area.top && box.y + box.height <= area.bottom - 2;

      if (inside && !taken.some(t => overlaps(t, box))) {
        taken.push(box);
        return true;
      }
      return false;
    });

    if (!placed) label.remove(); // the name still shows in the tooltip
  }
}

function boxOf(node) {
  const b = node.getBBox();
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}

function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width &&
         a.y < b.y + b.height && b.y < a.y + a.height;
}

// Keep the tooltip next to the mouse, flipping it to the left near the right edge of the window
function moveTooltip(event) {
  const box = tooltip.node().getBoundingClientRect();
  const rightEdge = window.scrollX + document.documentElement.clientWidth;
  const left = event.pageX + 14 + box.width > rightEdge
    ? event.pageX - 14 - box.width
    : event.pageX + 14;

  tooltip
    .style("left", `${Math.max(window.scrollX + 4, left)}px`)
    .style("top", `${event.pageY - 14}px`);
}

function highlightChartDot(id, on) {
  d3.select(chartElement).selectAll(".dots circle")
    .filter(d => d.id === id)
    .classed("is-hover", on);
}

// Legend above the chart; colours with nothing on screen are faded
function drawChartLegend(places) {
  const legend = d3.select("#chart-legend");
  legend.selectAll("*").remove();

  for (const item of colorLegendItems()) { // main.js
    const entry = legend.append("span")
      .attr("class", "item")
      .classed("off", !places.some(item.matches));
    entry.append("span").attr("class", "swatch").style("background", item.color);
    entry.append("span").text(item.label);
  }
}
