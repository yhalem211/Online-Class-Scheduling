<?php
// Start session
session_start();

// Check if user is logged in and is a department head
if (!isset($_SESSION["user_id"]) || $_SESSION["role"] !== "dept_head") {
    header("Location: login.php");
    exit();
}

// Include database connection
include 'database/db_connection.php';

// Get department info for the logged-in dept head
$user_id = $_SESSION["user_id"];
$query = "SELECT department_id, department FROM users WHERE user_id = '$user_id'";
$result = $conn->query($query);
$dept_info = $result->fetch_assoc();
$department_id = $dept_info['department_id'];
$department = $dept_info['department'];

// Check if department is assigned
if (!$department_id || !$department) {
    $error = "No department assigned to this Department Head. Please contact the admin to assign a department.";
}

// Fetch feedback related to schedules/system for this department
$feedback_query = "SELECT f.*, u.username 
                   FROM feedback f 
                   JOIN users u ON f.user_id = u.user_id 
                   WHERE u.department = '$department' 
                   ORDER BY f.submitted_at DESC 
                   LIMIT 5";
$feedback_result = $conn->query($feedback_query);
$feedbacks = $feedback_result ? $feedback_result->fetch_all(MYSQLI_ASSOC) : [];

$conn->close();
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Department Head Dashboard</title>
    <style>
        body {
background-image: url('image/admin.jpg');
            font-family: Arial, sans-serif;
            background-color: #f4f4f4;
            margin: 0;
            padding: 0;
            text-align: center;
        }
        header {
            background-color: #333;
            color: white;
            padding: 15px;
        }

        nav {
            margin: 20px;
        }
        nav a {
            margin: 10px;
            padding: 10px 15px;
            background-color: #808;
            color: white;
            text-decoration: none;
            border-radius: 5px;
        }
        nav a:hover {
            background-color: green;
        }
      
        .logout {
            background-color: red;
        }

        .error {
            color: red;
            padding: 10px;
            margin: 10px 0;
        }
    </style>
</head>
<body>
    <header>
        <h1>Department Head Dashboard</h1>
        <?php if (isset($error)): ?>
            <p class="error"><?php echo $error; ?></p>
        <?php else: ?>
            <p>Welcome, Department Head of <?php echo htmlspecialchars($department); ?>!</p>
        <?php endif; ?>
        <div>
            <nav>
                <?php if (!isset($error)): ?>
                    <a href="submit_dept_info.php">Submit Dept Info</a>
                    <a href="submit_course_instructor.php">Manage Courses & Instructors</a>
                    <a href="manage_schedule.php">Manage Schedules</a>
                    <a href="manage_feedback.php">View Feedback</a>
                <?php endif; ?>
                <a href="logout.php" class="logout">Logout</a>
            </nav>
        </div>
    </header>
</body>
</html>