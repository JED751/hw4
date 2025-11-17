import React, { Component } from "react";
import * as d3 from "d3";

class InteractiveStreamGraph extends Component {
  componentDidUpdate() {
    const chartData = this.props.csvData;
    console.log("Rendering chart with data:", chartData);
    // Don't render if data is empty
    if (!chartData || chartData.length === 0) {
      return;
    }

    // Define the LLM model names to visualize
    const llmModels = ["GPT-4", "Gemini", "PaLM-2", "Claude", "LLaMA-3.1"];

    // Write the D3.js code to create the interactive streamgraph visualization here

    const colors = {
      "GPT-4": "#e41a1c",
      "Gemini": "#377eb8",
      "PaLM-2": "#4daf4a",
      "Claude": "#984ea3",
      "LLaMA-3.1": "#ff7f00"
    };

    const svg = d3.select(".svg_parent");
    const svgWidth = 600;
    const svgHeight = 500;

    svg.selectAll("*").remove();

    const margin = { top: 100, right: 200, bottom: 50, left: 20 };
    const width = svgWidth - margin.left - margin.right;
    const height = svgHeight - margin.top - margin.bottom;

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const parseTime = d3.timeParse("%Y-%m-%d");
    const barDateFormat = d3.timeFormat("%b");

    const dateKey = Object.keys(chartData[0]).find((k) =>
      k.toLowerCase().includes("date")
    );

    let data = chartData.map((d) => {
      let dateString;

      if (d[dateKey] instanceof Date) {
        dateString = d[dateKey].toISOString().slice(0, 10);
      } else {
        dateString = String(d[dateKey]).trim();
      }

      const parsed = parseTime(dateString);

      return {
        date: parsed,
        "LLaMA-3.1": +d["LLaMA-3.1"],
        Claude: +d["Claude"],
        "PaLM-2": +d["PaLM-2"],
        Gemini: +d["Gemini"],
        "GPT-4": +d["GPT-4"]

      };
    });

    data = data.sort((a, b) => a.date - b.date);

    const x = d3.scaleTime().domain(d3.extent(data, (d) => d.date)).range([0, width]);

    const stack = d3.stack().keys(llmModels).offset(d3.stackOffsetWiggle);

    const layers = stack(data);

    const y = d3
      .scaleLinear()
      .domain([
        d3.min(layers, (layer) => d3.min(layer, (d) => d[0])),
        d3.max(layers, (layer) => d3.max(layer, (d) => d[1])),
      ])
      .range([height, 0]);

    const area = d3
      .area().x((d) => x(d.data.date)).y0((d) => y(d[0])).y1((d) => y(d[1])).curve(d3.curveCatmullRom);

    g.append("g").attr("class", "x-axis").attr("transform", `translate(0,${height + 20})`)
      .call(
        d3.axisBottom(x).tickFormat(d3.timeFormat("%b")).ticks(data.length)
      );

    g.append("text").attr("x", width / 2).attr("y", height + 40).attr("text-anchor", "middle").style("font-size", "16px").style("font-weight", "bold");

    d3.select("#tooltip-streamgraph").remove();
    const tooltip = d3
      .select("body").append("div").attr("id", "tooltip-streamgraph").style("position", "absolute").style("background", "white").style("border", "1px solid #ccc")
      .style("padding", "8px").style("border-radius", "4px").style("box-shadow", "0 2px 6px rgba(0,0,0,0.2)").style("pointer-events", "none").style("opacity", 0);

    const titleDiv = tooltip.append("div").attr("class", "tooltip-title").style("font-weight", "bold").style("margin-bottom", "4px");

    const miniWidth = 280;
    const miniHeight = 180;
    const miniMargin = { top: 20, right: 10, bottom: 45, left: 50 };
    const innerWidth = miniWidth - miniMargin.left - miniMargin.right;
    const innerHeight = miniHeight - miniMargin.top - miniMargin.bottom;

    const miniSvg = tooltip.append("svg").attr("width", miniWidth).attr("height", miniHeight);

    const miniG = miniSvg.append("g").attr("transform", `translate(${miniMargin.left},${miniMargin.top})`);

    miniG.append("g").attr("class", "x-mini-axis").attr("transform", `translate(0,${innerHeight})`);

    miniG.append("g").attr("class", "y-mini-axis");

    let lastModel = null;

    const showTooltip = (model, event) => {

      tooltip.style("opacity", 1).style("left", event.pageX + 15 + "px").style("top", event.pageY - 20 + "px");

      titleDiv.style("color", colors[model]).text(model);

      const xMini = d3.scaleBand().domain(data.map((d) => barDateFormat(d.date))).range([0, innerWidth]).padding(0.1);

      const yMini = d3.scaleLinear().domain([0, d3.max(data, (d) => d[model])]).range([innerHeight, 0]).nice();

      const bars = miniG.selectAll("rect").data(data);

      const barsEnter = bars.enter().append("rect").attr("x", (d) => xMini(barDateFormat(d.date))).attr("width", xMini.bandwidth());

      const allBars = barsEnter.merge(bars);

      allBars.attr("y", (d) => yMini(d[model])).attr("height", (d) => innerHeight - yMini(d[model]));

      const isNewModel = lastModel !== model;
      lastModel = model;

      if (isNewModel) {
        allBars
          .transition().duration(350).attr("fill", colors[model]);
      } else {
        allBars.attr("fill", colors[model]);
      }

      bars.exit().remove();

      miniG
        .select(".x-mini-axis").call(d3.axisBottom(xMini)).selectAll("text").attr("transform", "rotate(-45)").style("text-anchor", "end").style("font-size", "9px");

      miniG.select(".y-mini-axis").call(d3.axisLeft(yMini).ticks(5));
    };

    const hideTooltip = () => tooltip.style("opacity", 0);

    g.selectAll(".layer")
      .data(layers).enter().append("path").attr("class", "layer").attr("d", area).attr("fill", (d) => colors[d.key]).attr("opacity", 0.9)
      .on("mousemove", function (event, layer) {
        d3.selectAll(".layer").attr("opacity", 0.3);
        d3.select(this).attr("opacity", 1);
        showTooltip(layer.key, event);
      })
      .on("mouseout", function () {
        d3.selectAll(".layer").attr("opacity", 0.9);
        hideTooltip();
      });

    const legend = svg
      .append("g").attr("transform", `translate(${margin.left + width + 30},${margin.top + 40})`
      );

    llmModels
      .slice().reverse()
      .forEach((model, i) => {
        const row = legend.append("g").attr("transform", `translate(0,${i * 32})`);

        row.append("rect").attr("width", 20).attr("height", 20).attr("rx", 3).attr("fill", colors[model]);

        row.append("text").attr("x", 30).attr("y", 15).style("font-size", "16px").style("font-weight", "bold").text(model);
      });
  }

  render() {
    return (
      <svg style={{ width: 600, height: 500 }} className="svg_parent">

      </svg>
    );
  }
}

export default InteractiveStreamGraph;