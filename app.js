var API_BASE = "http://127.0.0.1:8000";

function api(path) {
  return fetch(API_BASE + path).then(function (res) {
    if (!res.ok) {
      throw new Error("HTTP " + res.status + " " + res.statusText);
    }
    return res.json();
  });
}

function text(v) {
  if (v === null || v === undefined || v === "") {
    return "无";
  }
  return String(v);
}

function tags(arr) {
  if (!arr || arr.length === 0) {
    return "<span class='tag'>无实体</span>";
  }

  var html = "";
  for (var i = 0; i < arr.length; i++) {
    html += "<span class='tag'>" + text(arr[i]) + "</span>";
  }
  return html;
}

function showError(id, err) {
  var el = document.getElementById(id);
  if (el) {
    el.innerHTML = "<div class='error'>请求失败：" + err.message + "</div>";
  }
}

function loadStats() {
  var statsCards = document.getElementById("statsCards");
  var labelTable = document.getElementById("labelTable");
  var relationTable = document.getElementById("relationTable");

  statsCards.innerHTML = "<div class='loading'>正在加载统计数据...</div>";

  api("/api/stats")
    .then(function (data) {
      var questionCount = 0;
      var entityCount = 0;

      for (var i = 0; i < data.label_counts.length; i++) {
        var row = data.label_counts[i];
        if (row.label.indexOf("Question") !== -1) {
          questionCount = row.count;
        }
        if (row.label.indexOf("Entity") !== -1) {
          entityCount = row.count;
        }
      }

      statsCards.innerHTML =
        "<div class='stat-card'><div class='num'>" + data.total_nodes + "</div><div class='label'>总节点数</div></div>" +
        "<div class='stat-card'><div class='num'>" + data.total_relationships + "</div><div class='label'>总关系数</div></div>" +
        "<div class='stat-card'><div class='num'>" + questionCount + "</div><div class='label'>问题节点</div></div>" +
        "<div class='stat-card'><div class='num'>" + entityCount + "</div><div class='label'>实体节点</div></div>";

      var labelHtml = "";
      for (var j = 0; j < data.label_counts.length; j++) {
        labelHtml +=
          "<tr><td>" + data.label_counts[j].label.join(", ") + "</td><td>" +
          data.label_counts[j].count + "</td></tr>";
      }
      labelTable.innerHTML = labelHtml;

      var relHtml = "";
      for (var k = 0; k < data.relationship_counts.length; k++) {
        relHtml +=
          "<tr><td>" + data.relationship_counts[k].relationship_type + "</td><td>" +
          data.relationship_counts[k].count + "</td></tr>";
      }
      relationTable.innerHTML = relHtml;
    })
    .catch(function (err) {
      showError("statsCards", err);
    });
}

function searchQuestions() {
  var keyword = document.getElementById("searchInput").value.trim();
  var container = document.getElementById("searchResults");

  container.innerHTML = "<div class='loading'>正在检索问题...</div>";

  api("/api/search?q=" + encodeURIComponent(keyword) + "&limit=20")
    .then(function (data) {
      if (!data.results || data.results.length === 0) {
        container.innerHTML = "<div class='result-item'>没有找到相关问题。</div>";
        return;
      }

      var html = "";
      for (var i = 0; i < data.results.length; i++) {
        var item = data.results[i];
        html +=
          "<div class='result-item'>" +
          "<h4>" + text(item.question) + "</h4>" +
          "<p><strong>问题 ID：</strong>" + text(item.id) + "</p>" +
          "<p><strong>答案：</strong>" + text(item.answer) + "</p>" +
          "<p><strong>相关实体：</strong></p>" +
          "<div>" + tags(item.entities) + "</div>" +
          "</div>";
      }

      container.innerHTML = html;
    })
    .catch(function (err) {
      showError("searchResults", err);
    });
}

function loadMultiHop() {
  var keyword = document.getElementById("multiHopInput").value.trim();
  var container = document.getElementById("multiHopResults");

  container.innerHTML = "<div class='loading'>正在执行多跳查询...</div>";

  api("/api/multihop?q=" + encodeURIComponent(keyword) + "&limit=20")
    .then(function (data) {
      if (!data.results || data.results.length === 0) {
        container.innerHTML = "<div class='result-item'>没有找到多跳路径。</div>";
        return;
      }

      var html = "";
      for (var i = 0; i < data.results.length; i++) {
        var item = data.results[i];
        html +=
          "<div class='result-item'>" +
          "<h4>" + text(item.question) + "</h4>" +
          "<p><strong>答案：</strong>" + text(item.answer) + "</p>" +
          "<div class='path'>Question → " + text(item.entity_1) + " → " + text(item.entity_2) + "</div>" +
          "</div>";
      }

      container.innerHTML = html;
    })
    .catch(function (err) {
      showError("multiHopResults", err);
    });
}

function loadClusters() {
  var container = document.getElementById("clusterResults");
  container.innerHTML = "<div class='loading'>正在加载聚类结果...</div>";

  api("/api/cluster?limit=8&member_limit=8")
    .then(function (data) {
      if (!data.clusters || data.clusters.length === 0) {
        container.innerHTML = "<div class='result-item'>暂无聚类结果。</div>";
        return;
      }

      var html = "";
      for (var i = 0; i < data.clusters.length; i++) {
        var c = data.clusters[i];
        html +=
          "<div class='cluster-card'>" +
          "<h4>簇 " + c.cluster_id + "：" + text(c.center) + "</h4>" +
          "<p><strong>关系度：</strong>" + c.degree + "</p>" +
          "<p><strong>成员实体：</strong></p>" +
          "<div>" + tags(c.members) + "</div>" +
          "</div>";
      }

      container.innerHTML = html;
    })
    .catch(function (err) {
      showError("clusterResults", err);
    });
}

function loadGraph() {
  var keyword = document.getElementById("graphInput").value.trim();
  var chartDom = document.getElementById("graphChart");

  chartDom.innerHTML = "正在加载图谱...";

  api("/api/graph?q=" + encodeURIComponent(keyword) + "&limit=35")
    .then(function (data) {
      chartDom.innerHTML = "";

      if (typeof echarts === "undefined") {
        chartDom.innerHTML = "<div class='error'>ECharts 未加载，请检查网络。</div>";
        return;
      }

      var chart = echarts.init(chartDom);

      var nodes = [];
      for (var i = 0; i < data.nodes.length; i++) {
        var n = data.nodes[i];
        nodes.push({
          id: n.id,
          name: n.name,
          category: n.category,
          full_text: n.full_text,
          symbolSize: n.category === "Question" ? 48 : 34
        });
      }

      var links = [];
      for (var j = 0; j < data.links.length; j++) {
        var l = data.links[j];
        links.push({
          source: l.source,
          target: l.target,
          name: l.name
        });
      }

      chart.setOption({
        tooltip: {},
        legend: {
          data: ["Question", "Entity"]
        },
        series: [
          {
            type: "graph",
            layout: "force",
            roam: true,
            draggable: true,
            categories: [
              { name: "Question" },
              { name: "Entity" }
            ],
            data: nodes,
            links: links,
            force: {
              repulsion: 220,
              edgeLength: 120
            },
            label: {
              show: true,
              fontSize: 11
            },
            edgeSymbol: ["none", "arrow"],
            edgeSymbolSize: 8,
            lineStyle: {
              width: 1.5,
              curveness: 0.15
            }
          }
        ]
      });
    })
    .catch(function (err) {
      chartDom.innerHTML = "<div class='error'>图谱加载失败：" + err.message + "</div>";
    });
}

function loadTopEntities() {
  var chartDom = document.getElementById("entityChart");

  chartDom.innerHTML = "正在加载高频实体...";

  api("/api/top-entities?limit=15")
    .then(function (data) {
      chartDom.innerHTML = "";

      if (typeof echarts === "undefined") {
        chartDom.innerHTML = "<div class='error'>ECharts 未加载，请检查网络。</div>";
        return;
      }

      var rows = data.results || [];
      var names = [];
      var counts = [];

      for (var i = rows.length - 1; i >= 0; i--) {
        names.push(rows[i].entity);
        counts.push(rows[i].mention_count);
      }

      var chart = echarts.init(chartDom);

      chart.setOption({
        tooltip: {},
        grid: {
          left: 120,
          right: 30,
          top: 30,
          bottom: 30
        },
        xAxis: {
          type: "value",
          name: "提及次数"
        },
        yAxis: {
          type: "category",
          data: names
        },
        series: [
          {
            name: "提及次数",
            type: "bar",
            data: counts
          }
        ]
      });
    })
    .catch(function (err) {
      chartDom.innerHTML = "<div class='error'>高频实体加载失败：" + err.message + "</div>";
    });
}

window.onload = function () {
  loadStats();
  searchQuestions();
  loadMultiHop();
  loadClusters();
  loadGraph();
  loadTopEntities();
};
