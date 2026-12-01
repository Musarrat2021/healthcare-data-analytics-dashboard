// Store the appointment records from the uploaded CSV file.
let appointments = [];

let monthlyChart = null;
let statusChart = null;
let ageChart = null;

const months = [
  "January", "February", "March", "April",
  "May", "June", "July", "August",
  "September", "October", "November", "December"
];

const ageGroups = ["0–17", "18–34", "35–49", "50–64", "65+"];

// Read the uploaded CSV file.
document.getElementById("csvFile").addEventListener("change", function(event) {
  const file = event.target.files[0];

  if (!file) {
    return;
  }

  const reader = new FileReader();

  reader.onload = function(e) {
    try {
      appointments = readCSV(e.target.result);

      if (appointments.length === 0) {
        throw new Error("The CSV file does not contain any appointment records.");
      }

      updateDashboard();

      document.getElementById("uploadMessage").textContent =
        "Successfully loaded " + file.name + " (" +
        appointments.length + " records).";

    } catch (error) {
      appointments = [];

      document.getElementById("uploadMessage").textContent =
        "Error: " + error.message;

      document.getElementById("appointmentsBody").innerHTML =
        '<tr><td colspan="5">Please upload a valid CSV file.</td></tr>';
    }
  };

  reader.onerror = function() {
    document.getElementById("uploadMessage").textContent =
      "Could not read the selected file.";
  };

  reader.readAsText(file);
});


// Read CSV text and convert each row into an appointment.
function readCSV(csvText) {
  const lines = csvText.trim().split(/\r?\n/);

  if (lines.length < 2) {
    throw new Error("The CSV file needs a header and at least one data row.");
  }

  const headers = parseCSVLine(lines[0]).map(header =>
    header.trim().toLowerCase()
  );

  const requiredHeaders = ["id", "clinic", "date", "age", "status"];

  requiredHeaders.forEach(header => {
    if (!headers.includes(header)) {
      throw new Error("Missing required column: " + header);
    }
  });

  const records = [];

  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "") {
      continue;
    }

    const values = parseCSVLine(lines[i]);

    if (values.length !== headers.length) {
      throw new Error("Incorrect number of values on row " + (i + 1) + ".");
    }

    const record = {};

    headers.forEach((header, index) => {
      record[header] = values[index].trim();
    });

    if (!record.id || !record.clinic || !record.date ||
        !record.age || !record.status) {
      throw new Error("A required value is missing on row " + (i + 1) + ".");
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(record.date)) {
      throw new Error("Invalid date on row " + (i + 1) + ". Use YYYY-MM-DD.");
    }

    const dateParts = record.date.split("-").map(Number);
    const date = new Date(dateParts[0], dateParts[1] - 1, dateParts[2]);

    if (
      date.getFullYear() !== dateParts[0] ||
      date.getMonth() !== dateParts[1] - 1 ||
      date.getDate() !== dateParts[2]
    ) {
      throw new Error("Invalid calendar date on row " + (i + 1) + ".");
    }

    const status = record.status.toLowerCase();

    if (!["completed", "scheduled", "cancelled"].includes(status)) {
      throw new Error("Invalid appointment status on row " + (i + 1) + ".");
    }

    record.status =
      status.charAt(0).toUpperCase() + status.slice(1);

    records.push(record);
  }

  return records;
}


// Split one CSV line into its individual values.
// This also handles quoted values containing commas.
function parseCSVLine(line) {
  const values = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const character = line[i];

    if (character === '"') {
      if (insideQuotes && line[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (character === "," && !insideQuotes) {
      values.push(value);
      value = "";
    } else {
      value += character;
    }
  }

  if (insideQuotes) {
    throw new Error("A quoted value was not closed correctly.");
  }

  values.push(value);

  return values;
}


// Update all dashboard sections using the uploaded data.
function updateDashboard() {
  updateSummary();
  displayAppointments();
  updateCharts();

  const year = appointments[0].date.substring(0, 4);

  document.getElementById("reportingPeriod").textContent =
    "Reporting year: " + year;
}


// Calculate the four summary cards.
function updateSummary() {
  const completed = appointments.filter(
    item => item.status === "Completed"
  ).length;

  const cancelled = appointments.filter(
    item => item.status === "Cancelled"
  ).length;

  const completionRate = Math.round(
    completed / appointments.length * 100
  );

  document.getElementById("totalAppointments").textContent =
    appointments.length;

  document.getElementById("completedAppointments").textContent =
    completed;

  document.getElementById("cancelledAppointments").textContent =
    cancelled;

  document.getElementById("completionRate").textContent =
    completionRate + "%";
}


// Display the uploaded appointments in the table.
function displayAppointments() {
  const filter = document.getElementById("statusFilter").value;
  const tableBody = document.getElementById("appointmentsBody");

  tableBody.innerHTML = "";

  const filtered = appointments.filter(item =>
    filter === "All" || item.status === filter
  );

  if (filtered.length === 0) {
    tableBody.innerHTML =
      '<tr><td colspan="5">No records match this filter.</td></tr>';
    return;
  }

  filtered.forEach(item => {
    const row = document.createElement("tr");

    const values = [
      item.id,
      item.clinic,
      item.date,
      item.age,
      item.status
    ];

    values.forEach((value, index) => {
      const cell = document.createElement("td");

      if (index === 4) {
        const pill = document.createElement("span");
        pill.className = "pill " + item.status;
        pill.textContent = value;
        cell.appendChild(pill);
      } else {
        cell.textContent = value;
      }

      row.appendChild(cell);
    });

    tableBody.appendChild(row);
  });
}


// Update all three charts using the uploaded appointments.
function updateCharts() {
  const year = appointments[0].date.substring(0, 4);

  // Count appointments for each month of the reporting year.
  const monthlyCounts = Array(12).fill(0);

  appointments.forEach(item => {
    if (item.date.substring(0, 4) === year) {
      const month = Number(item.date.substring(5, 7)) - 1;
      monthlyCounts[month]++;
    }
  });

  // Count appointment statuses.
  const completed = appointments.filter(
    item => item.status === "Completed"
  ).length;

  const scheduled = appointments.filter(
    item => item.status === "Scheduled"
  ).length;

  const cancelled = appointments.filter(
    item => item.status === "Cancelled"
  ).length;

  // Count age groups.
  const ageCounts = ageGroups.map(group =>
    appointments.filter(item => item.age === group).length
  );

  // Monthly appointments chart.
  if (monthlyChart) {
    monthlyChart.destroy();
  }

  monthlyChart = new Chart(document.getElementById("monthlyChart"), {
    type: "bar",
    data: {
      labels: months,
      datasets: [{
        label: "Appointments",
        data: monthlyCounts,
        backgroundColor: "#1596a3",
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 }
        },
        x: {
          grid: { display: false }
        }
      }
    }
  });

  // Appointment status chart.
  if (statusChart) {
    statusChart.destroy();
  }

  statusChart = new Chart(document.getElementById("statusChart"), {
    type: "doughnut",
    data: {
      labels: ["Completed", "Scheduled", "Cancelled"],
      datasets: [{
        data: [completed, scheduled, cancelled],
        backgroundColor: ["#269b70", "#4c83c3", "#e47b68"],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            usePointStyle: true,
            padding: 18
          }
        }
      },
      cutout: "66%"
    }
  });

  // Patient age group chart.
  if (ageChart) {
    ageChart.destroy();
  }

  ageChart = new Chart(document.getElementById("ageChart"), {
    type: "bar",
    data: {
      labels: ageGroups,
      datasets: [{
        label: "Appointments",
        data: ageCounts,
        backgroundColor: "#76b9bd",
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            precision: 0,
            stepSize: 1
          }
        },
        x: {
          grid: { display: false }
        }
      }
    }
  });
}


// Apply the status filter whenever the user changes it.
document.getElementById("statusFilter").addEventListener("change", function() {
  displayAppointments();
});