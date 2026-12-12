
/* =================================
   STABILIZER MONITORING SYSTEM
   VERSION 0.1
================================= */

// DATABASE SIMULASI (1 STABILIZER 3 PHASE)

const device = {
    id: "STB-ESP32-001",
    input: 398.2, output: 380.4, current: 42.5,
    frequency: 50.0, temperature: 42,
    // Tegangan Line-Neutral dan arus per phase
    phases: {
        R: { vin: 229.8, vout: 219.6, current: 42.5 },
        S: { vin: 231.2, vout: 220.3, current: 40.1 },
        T: { vin: 227.5, vout: 219.9, current: 44.0 }
    }
};

const devices = [device];
let selectedDevice = device;

// FUNGSI RANDOM SIMULASI
function randomChange(value, range) {
    return value + (Math.random() - 0.5) * range;
}

// FORMAT ANGKA
function format(value) {
    return value.toFixed(1);
}

// UPDATE DATA SIMULASI
function simulateData() {
    const d = device;
    ["R", "S", "T"].forEach(p => {
        const ph = d.phases[p];
        ph.vin = randomChange(ph.vin, 2.0);
        ph.vout = randomChange(ph.vout, 0.8);
        ph.current = Math.max(0, randomChange(ph.current, 2.0));
    });
    // Nilai rata-rata Line-Line untuk kartu & grafik
    d.input = lineAvg("vin");
    d.output = lineAvg("vout");
    d.current = (d.phases.R.current + d.phases.S.current + d.phases.T.current) / 3;
    d.frequency = randomChange(50, 0.2);
    d.temperature = randomChange(d.temperature, 1.3);
}

// TEGANGAN LINE-LINE DARI DUA PHASE (asumsi beda sudut 120°)
function lineVoltage(a, b, key) {
    const va = device.phases[a][key], vb = device.phases[b][key];
    return Math.sqrt(va * va + vb * vb + va * vb);
}
function lineAvg(key) {
    return (lineVoltage("R","S",key) + lineVoltage("S","T",key) + lineVoltage("T","R",key)) / 3;
}

// UPDATE DASHBOARD
function updateDashboard() {

    const d = selectedDevice;

    document.getElementById(
        "inputVoltage"
    ).innerHTML =
        format(d.input) + " <span>V</span>";

    document.getElementById(
        "outputVoltage"
    ).innerHTML =
        format(d.output) + " <span>V</span>";

    document.getElementById(
        "current"
    ).innerHTML =
        format(d.current) + " <span>A</span>";

    document.getElementById(
        "frequency"
    ).innerHTML =
        format(d.frequency) + " <span>Hz</span>";

    document.getElementById(
        "temperature"
    ).textContent =
        format(d.temperature) + " °C";

    updateTable();

    updateChart();

}

// UPDATE PHASE TABLE
function phaseStatus(dev) {
    const a = Math.abs(dev);
    if (a > 10) return '<td style="color:var(--red)">CRITICAL</td>';
    if (a > 5) return '<td style="color:var(--amber)">WARNING</td>';
    return '<td class="normal">NORMAL</td>';
}

function updateTable() {
    const rows = [];
    // Line-Line (nominal 380 V)
    [["R","S"], ["S","T"], ["T","R"]].forEach(([a, b]) => {
        const vin = lineVoltage(a, b, "vin"), vout = lineVoltage(a, b, "vout");
        const dev = (vout - 380) / 380 * 100;
        rows.push(`<tr><td>${a}-${b}</td><td>Line-Line</td><td>${format(vin)} V</td>
            <td>${format(vout)} V</td><td>-</td><td>${dev >= 0 ? "+" : ""}${format(dev)} %</td>${phaseStatus(dev)}</tr>`);
    });
    // Line-Neutral (nominal 220 V)
    ["R", "S", "T"].forEach(p => {
        const ph = device.phases[p];
        const dev = (ph.vout - 220) / 220 * 100;
        rows.push(`<tr><td>${p}-N</td><td>Line-Neutral</td><td>${format(ph.vin)} V</td>
            <td>${format(ph.vout)} V</td><td>${format(ph.current)} A</td><td>${dev >= 0 ? "+" : ""}${format(dev)} %</td>${phaseStatus(dev)}</tr>`);
    });
    document.getElementById("phaseTable").innerHTML = rows.join("");
}

// GRAFIK VOLTAGE
const ctx = document.getElementById(
    "voltageChart"
);

const voltageChart = new Chart(ctx, {

    type: "line",

    data: {

        labels: [],

        datasets: [

            {
                label: "Input Voltage",
                data: [],
                borderColor: "#38bdf8",
                backgroundColor: "#38bdf8",
                tension: 0.35
            },

            {
                label: "Output Voltage",
                data: [],
                borderColor: "#36d399",
                backgroundColor: "#36d399",
                tension: 0.35
            }

        ]

    },

    options: {

        responsive: true,

        maintainAspectRatio: true,

        animation: false,

        plugins: {

            legend: {
                labels: {
                    color: "#cbd5e1"
                }
            }

        },

        scales: {

            x: {
                ticks: {
                    color: "#8ea3bd"
                },
                grid: {
                    color: "#263b55"
                }
            },

            y: {
                ticks: {
                    color: "#8ea3bd"
                },
                grid: {
                    color: "#263b55"
                }
            }

        }

    }

});

// UPDATE GRAFIK
function updateChart() {
    const chart = voltageChart;
    const now = new Date().toLocaleTimeString();
    chart.data.labels.push(now);
    chart.data.datasets[0].data.push(
        selectedDevice.input
    );

    chart.data.datasets[1].data.push(
        selectedDevice.output
    );

    // Simpan maksimal 20 titik data

    if (chart.data.labels.length > 20) {

        chart.data.labels.shift();

        chart.data.datasets.forEach(dataset => {
            dataset.data.shift();
        });

    }

    chart.update();

}

// MAIN LOOP
function mainLoop() {
    simulateData();
    updateDashboard();

}

// JALANKAN
simulateData();
updateDashboard();

setInterval(mainLoop, 5000);

console.log(
    "Stabilizer Monitoring System Started"
);