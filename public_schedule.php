<?php
// Enable error reporting for debugging
ini_set('display_errors', 1);
error_reporting(E_ALL);

// Include database connection
include 'database/db_connection.php';

// Fetch departments
$departments_query = "SELECT dept_id, dept_name FROM departments";
$departments_result = $conn->query($departments_query);
if ($departments_result === false) {
    die("Departments query failed: " . $conn->error);
}
$departments = $departments_result->fetch_all(MYSQLI_ASSOC);

// Initialize variables for filters
$selected_dept_id = isset($_GET['dept_id']) ? $conn->real_escape_string($_GET['dept_id']) : '';
$selected_batch_id = isset($_GET['batch_id']) ? $conn->real_escape_string($_GET['batch_id']) : '';
$selected_section_id = isset($_GET['section_id']) ? $conn->real_escape_string($_GET['section_id']) : '';

// Fetch department name for print
$dept_name = '';
if ($selected_dept_id) {
    $dept_query = "SELECT dept_name FROM departments WHERE dept_id = '$selected_dept_id'";
    $dept_result = $conn->query($dept_query);
    if ($dept_result && $dept_result->num_rows > 0) {
        $dept_row = $dept_result->fetch_assoc();
        $dept_name = htmlspecialchars($dept_row['dept_name']);
    }
}

// Fetch batches based on selected department
$batches = [];
$batch_name = '';
if ($selected_dept_id) {
    $batches_query = "SELECT id, batch_name FROM batches WHERE dept_id = '$selected_dept_id'";
    $batches_result = $conn->query($batches_query);
    if ($batches_result === false) {
        die("Batches query failed: " . $conn->error);
    }
    $batches = $batches_result->fetch_all(MYSQLI_ASSOC);

    // Fetch batch name for print
    if ($selected_batch_id) {
        $batch_query = "SELECT batch_name FROM batches WHERE id = '$selected_batch_id'";
        $batch_result = $conn->query($batch_query);
        if ($batch_result && $batch_result->num_rows > 0) {
            $batch_row = $batch_result->fetch_assoc();
            $batch_name = htmlspecialchars($batch_row['batch_name']);
        }
    }
}

// Fetch sections based on selected batch
$sections = [];
$section_name = '';
if ($selected_batch_id) {
    $sections_query = "SELECT id, section_name FROM sections WHERE batch_id = '$selected_batch_id'";
    $sections_result = $conn->query($sections_query);
    if ($sections_result === false) {
        die("Sections query failed: " . $conn->error);
    }
    $sections = $sections_result->fetch_all(MYSQLI_ASSOC);

    // Fetch section name for print
    if ($selected_section_id) {
        $section_query = "SELECT section_name FROM sections WHERE id = '$selected_section_id'";
        $section_result = $conn->query($section_query);
        if ($section_result && $section_result->num_rows > 0) {
            $section_row = $section_result->fetch_assoc();
            $section_name = htmlspecialchars($section_row['section_name']);
        }
    }
}

// Fetch schedules based on filters
$schedules = [];
if ($selected_section_id) {
    $schedules_query = "SELECT ss.*, s.section_name, c.course_code, c.course_title, c.course_type, ss.schedule_type, i.instructor_name, r.room_name, b.building_name 
                        FROM section_schedules ss 
                        JOIN sections s ON ss.section_id = s.id 
                        JOIN courses c ON ss.course_id = c.course_id 
                        JOIN instructors i ON ss.instructor_id = i.instructor_id 
                        JOIN rooms r ON ss.room_id = r.id 
                        JOIN buildings b ON r.building_id = b.id 
                        WHERE ss.section_id = '$selected_section_id'";
    $schedules_result = $conn->query($schedules_query);
    if ($schedules_result === false) {
        die("Schedules query failed: " . $conn->error);
    }
    $schedules = $schedules_result->fetch_all(MYSQLI_ASSOC);
}
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Public Schedule - Class Scheduling</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            margin: 0;
            padding: 0;
            background-color: #f4f4f4;
            background-image: url('image/photo2.jpg');
            background-size: contain; /* Minimize image size to fit within the viewport */
            background-position: center;
            background-repeat: repeat; /* Repeat the image to cover the entire page */
            min-height: 100vh;
        }
        header {
            background-color: rgba(00, 00, 255, 0.8);
            color: white;
            padding: 10px 0;
            text-align: center;
        }
        header img {
            max-width: 100px;
        }
        nav ul {
            list-style: none;
            padding: 0;
            margin: 10px 0;
        }
        nav ul li {
            display: inline;
            margin: 0 15px;
        }
        nav ul li a {
            color: white;
            text-decoration: none;
            padding: 5px 10px;
            transition: background-color 0.3s;
        }
        nav ul li a:hover {
            background-color: rgba(00, 255, 00, 0.7);
        }
        main {
            text-align: center;
            padding: 20px;
            background-color: rgba(160, 160, 160, 0.7);
            margin: 20px auto;
            width: 90%;
            max-width: 1100px;
            border-radius: 5px;
        }
        h1 {
            color: #333;
        }
        .filter-form {
            margin-bottom: 20px;
        }
        select {
            padding: 8px;
            margin: 5px;
            width: 200px;
            border: 1px solid #ddd;
            border-radius: 4px;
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
            background-color: #555;
            color: white;
        }
        td {
            background-color: #752;
            color: white;
        }
        p {
            font-size: 1.1em;
            color: #666;
        }
        .print-button {
            display: inline-block;
            padding: 10px 15px;
            background-color: #4CAF50;
            color: white;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            margin-top: 15px;
        }
        .print-button:hover {
            background-color: #45a049;
        }
        .print-header {
            display: none;
            text-align: center;
            margin-bottom: 20px;
        }
        .print-details {
            margin-bottom: 10px;
            font-size: 1em;
        }
        .print-details span {
            font-weight: bold;
        }

        /* Print-specific styles */
        @media print {
            body {
                background: none;
                margin: 0;
            }
            header, nav, .filter-form, .print-button, h1 {
                display: none;
            }
            main {
                background: none;
                background-color: rgba(00, 102, 102, 0.8);
                margin: 0;
                padding: 10px;
                width: 100%;
                max-width: 100%;
                border-radius: 0;
                box-shadow: none;
            }
            .print-header {
                display: block;
                font-size: 1.5em;
                font-weight: bold;
            }
            .print-details {
                display: block;
            }
            h2 {
                font-size: 1.2em;
                margin-bottom: 10px;
            }
            table {
                background-color: rgba(00, 102, 102, 0.8);
                width: 100%;
                font-size: 12pt;
            }
            th, td {
                padding: 5px;
                border: 1px solid #000;
            }
            th {
                background-color: #ddd;
                color: #000;
            }
            p {
                display: none;
            }
        }
    </style>
    <script>
        function updateFilters() {
            document.getElementById('filterForm').submit();
        }

        function printSchedule() {
            window.print();
        }
    </script>
</head>
<body>
    <header>
        <img src="image/DMUlog.png" alt="Markos University Logo">
        <nav>
            <ul>
                <li><a href="index.php">Home</a></li>
                <li><a href="public_schedule.php">View Schedule</a></li>
                <li><a href="login.php">Login</a></li>
                <li><a href="signup.php">Sign Up</a></li>
            </ul>
        </nav>
    </header>
    <main>
        <h1>Class Schedule</h1>
        <form id="filterForm" method="get" class="filter-form">
            <label for="dept_id">Department:</label>
            <select name="dept_id" id="dept_id" onchange="updateFilters()">
                <option value="">-- Select Department --</option>
                <?php foreach ($departments as $dept): ?>
                    <option value="<?php echo $dept['dept_id']; ?>" <?php echo $selected_dept_id == $dept['dept_id'] ? 'selected' : ''; ?>>
                        <?php echo htmlspecialchars($dept['dept_name']); ?>
                    </option>
                <?php endforeach; ?>
            </select><br>

            <label for="batch_id">Batch:</label>
            <select name="batch_id" id="batch_id" onchange="updateFilters()" <?php echo !$selected_dept_id ? 'disabled' : ''; ?>>
                <option value="">-- Select Batch --</option>
                <?php foreach ($batches as $batch): ?>
                    <option value="<?php echo $batch['id']; ?>" <?php echo $selected_batch_id == $batch['id'] ? 'selected' : ''; ?>>
                        <?php echo htmlspecialchars($batch['batch_name']); ?>
                    </option>
                <?php endforeach; ?>
            </select><br>

            <label for="section_id">Section:</label>
            <select name="section_id" id="section_id" onchange="updateFilters()" <?php echo !$selected_batch_id ? 'disabled' : ''; ?>>
                <option value="">-- Select Section --</option>
                <?php foreach ($sections as $section): ?>
                    <option value="<?php echo $section['id']; ?>" <?php echo $selected_section_id == $section['id'] ? 'selected' : ''; ?>>
                        <?php echo htmlspecialchars($section['section_name']); ?>
                    </option>
                <?php endforeach; ?>
            </select><br>
        </form>

        <?php if ($selected_section_id && !empty($schedules)): ?>
            <div class="print-header">
                Debre Markos University Burie Campus
                Class Schedule
                <div class="print-details">
                    <span>Department:</span> <?php echo $dept_name; ?> | 
                    <span>Batch:</span> <?php echo $batch_name; ?> | 
                    <br>
                    <span>Section:</span> <?php echo $section_name; ?>
                </div>
            </div>
            
            <table>
                <tr>
                    <th>Course</th>
                    <th>Instructor</th>
                    <th>Room</th>
                    <th>Day</th>
                    <th>Time</th>
                </tr>
                <?php foreach ($schedules as $schedule): 
                    $course_display = htmlspecialchars($schedule['course_title'] . ' (' . $schedule['schedule_type'] . ')');
                ?>
                    <tr>
                        <td><?php echo $course_display; ?></td>
                        <td><?php echo htmlspecialchars($schedule['instructor_name']); ?></td>
                        <td><?php echo htmlspecialchars($schedule['room_name'] . ' (' . $schedule['building_name'] . ')'); ?></td>
                        <td><?php echo htmlspecialchars($schedule['day']); ?></td>
                        <td><?php echo htmlspecialchars($schedule['start_time'] . ' - ' . $schedule['end_time']); ?></td>
                    </tr>
                <?php endforeach; ?>
            </table>
            <button class="print-button" onclick="printSchedule()">Print Schedule</button>
        <?php elseif ($selected_section_id): ?>
            <p>No schedules found for this section.</p>
        <?php else: ?>
            <p>Please select a department, batch, and section to view the schedule.</p>
        <?php endif; ?>
    </main>
</body>
</html>

<?php
$conn->close();
?>