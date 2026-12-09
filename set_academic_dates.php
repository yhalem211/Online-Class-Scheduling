<?php
// Start session
session_start();

// Check if user is logged in and is an admin
if (!isset($_SESSION["user_id"]) || $_SESSION["role"] !== "admin") {
    header("Location: login.php");
    exit();
}

// Include database connection
include 'database/db_connection.php';

// Handle form submission
if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $academic_year = $conn->real_escape_string($_POST["academic_year"]);
    $semester = $conn->real_escape_string($_POST["semester"]);
    $start_date = $conn->real_escape_string($_POST["start_date"]);
    $end_date = $conn->real_escape_string($_POST["end_date"]);
    $date_id = isset($_POST["date_id"]) ? $conn->real_escape_string($_POST["date_id"]) : null;

    // Validation: Ensure start date is before end date
    if (strtotime($start_date) >= strtotime($end_date)) {
        $error = "Start date must be before end date!";
    } else {
        if ($date_id) {
            // Update existing date
            $sql = "UPDATE academic_dates SET academic_year='$academic_year', semester='$semester', 
                    start_date='$start_date', end_date='$end_date' WHERE date_id='$date_id'";
        } else {
            // Insert new date
            $sql = "INSERT INTO academic_dates (academic_year, semester, start_date, end_date) 
                    VALUES ('$academic_year', '$semester', '$start_date', '$end_date')";
        }

        if ($conn->query($sql) === TRUE) {
            $success = $date_id ? "Academic dates updated successfully!" : "Academic dates set successfully!";
        } else {
            $error = "Error: " . $conn->error;
        }
    }
}

// Fetch existing academic dates
$dates_result = $conn->query("SELECT * FROM academic_dates");
$academic_dates = $dates_result ? $dates_result->fetch_all(MYSQLI_ASSOC) : [];

$conn->close();
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Set Academic Dates</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            background-color: #f4f4f4;
            margin: 0;
            padding: 20px;
            text-align: center;
        }
        .container {
            margin: 20px auto;
            width: 80%;
            background-color: white;
            padding: 20px;
            border-radius: 5px;
            box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
        }
        h2 {
            color: #333;
        }
        form {
            max-width: 500px;
            margin: 0 auto;
        }
        label {
            display: block;
            margin: 10px 0 5px;
            text-align: left;
        }
        input, select {
            width: 100%;
            padding: 8px;
            margin-bottom: 10px;
            border: 1px solid #ddd;
            border-radius: 4px;
            box-sizing: border-box;
        }
        .button {
            display: inline-block;
            padding: 10px 15px;
            background-color: #4CAF50;
            color: white;
            text-decoration: none;
            border: none;
            border-radius: 5px;
            cursor: pointer;
        }
        .button:hover {
            background-color: #45a049;
        }
        .error {
            color: red;
        }
        .success {
            color: green;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
        }
        th, td {
            padding: 10px;
            border: 1px solid #ddd;
        }
        th {
            background-color: #333;
            color: white;
        }
        .edit-button {
            background-color: #FFA500;
        }
    </style>
</head>
<body>
    <div class="container">
        <h2>Set Academic Dates</h2>
        <a href="admin_dashboard.php" class="button" style="margin-bottom: 20px;">Back to Dashboard</a>

        <?php if (isset($error)) echo "<p class='error'>$error</p>"; ?>
        <?php if (isset($success)) echo "<p class='success'>$success</p>"; ?>

        <!-- Form to set or update academic dates -->
        <form method="post">
            <input type="hidden" name="date_id" id="date_id" value="">
            <label>Academic Year (e.g., 2024-2025):</label>
            <input type="text" name="academic_year" id="academic_year" required>
            <label>Semester:</label>
            <select name="semester" id="semester" required>
                <option value="1st semster">1st semster</option>
                <option value="2nd semter">2nd semter</option>
                <option value="3rd semter">3rd semter</option>
            </select>
            <label>Start Date:</label>
            <input type="date" name="start_date" id="start_date" required>
            <label>End Date:</label>
            <input type="date" name="end_date" id="end_date" required>
            <button type="submit" class="button">Save Dates</button>
        </form>

        <!-- Display existing academic dates -->
        <?php if (!empty($academic_dates)): ?>
            <h3>Existing Academic Dates</h3>
            <table>
                <tr>
                    <th>Academic Year</th>
                    <th>Semester</th>
                    <th>Start Date</th>
                    <th>End Date</th>
                    <th>Action</th>
                </tr>
                <?php foreach ($academic_dates as $date): ?>
                <tr>
                    <td><?php echo $date['academic_year']; ?></td>
                    <td><?php echo $date['semester']; ?></td>
                    <td><?php echo $date['start_date']; ?></td>
                    <td><?php echo $date['end_date']; ?></td>
                    <td>
                        <button class="button edit-button" onclick="editDate(
                            '<?php echo $date['date_id']; ?>',
                            '<?php echo $date['academic_year']; ?>',
                            '<?php echo $date['semester']; ?>',
                            '<?php echo $date['start_date']; ?>',
                            '<?php echo $date['end_date']; ?>'
                        )">Edit</button>
                    </td>
                </tr>
                <?php endforeach; ?>
            </table>
        <?php endif; ?>
    </div>

    <script>
        function editDate(date_id, academic_year, semester, start_date, end_date) {
            document.getElementById('date_id').value = date_id;
            document.getElementById('academic_year').value = academic_year;
            document.getElementById('semester').value = semester;
            document.getElementById('start_date').value = start_date;
            document.getElementById('end_date').value = end_date;
        }
    </script>
</body>
</html>