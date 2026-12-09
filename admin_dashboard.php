<?php
// Start session
session_start();

// Check if user is logged in and is an admin
if (!isset($_SESSION["user_id"]) || $_SESSION["role"] !== "admin") {
    header("Location: login.php"); // Redirect to login if not an admin
    exit();
}

// Include database connection
include 'database/db_connection.php';

// Fetch total number of users
$result = $conn->query("SELECT COUNT(*) AS total_users FROM users");
$total_users = $result->fetch_assoc()['total_users'];

// Fetch total number of departments
$dept_result = $conn->query("SELECT COUNT(*) AS total_depts FROM departments");
$total_depts = $dept_result->fetch_assoc()['total_depts'];

// Fetch total number of schedules
$schedule_result = $conn->query("SELECT COUNT(*) AS total_schedules FROM section_schedules");
$total_schedules = $schedule_result->fetch_assoc()['total_schedules'];

$conn->close();
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin Dashboard</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
            font-family: 'Arial', sans-serif;
        }

        body {
            background: linear-gradient(135deg, #f4f4f4, #d9e2ec);
            background-image: url('image/admin.jpg');
            min-height: 100vh;
            color: #333;
        }

        /* Header */
        header {
            background-color: rgba(102, 102, 255, 0.8);
            color: white;
            padding: 20px;
            text-align: center;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
            position: relative;
        }
        header img {
            max-width: 100px;
        }
        header p {
            font-size: 1.1em;
            opacity: 0.9;
        }

        /* Navigation */
        nav {
            background-color: rgba(255, 153, 255, 0.8);
            padding: 10px 0;
            display: flex;
            justify-content: center;
        }

        nav ul {
            list-style: none;
            display: flex;
            gap: 20px;
        }

        nav ul li a {
            color: white;
            text-decoration: none;
            padding: 10px 20px;
            font-size: 1.1em;
            border-radius: 5px;
            transition: background-color 0.3s, transform 0.2s;
        }

        nav ul li a:hover {
            background-color: rgba(0, 255, 0, 0.8);
            transform: scale(1.05);
        }

        /* Container */
        .container {
            max-width: 1200px;
            margin: 30px auto;
            padding: 0 20px;
        }

        /* Stats Section */
        .stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }

        .stat-card {
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
            text-align: center;
            transition: transform 0.3s, box-shadow 0.3s;
        }

        .stat-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
        }

        .stat-card i {
            font-size: 2em;
            color: #2c3e50;
            margin-bottom: 10px;
        }

        .stat-card h3 {
            font-size: 1.5em;
            margin-bottom: 5px;
            color: #2c3e50;
        }

        .stat-card p {
            font-size: 1em;
            color: #666;
        }

        /* Management Cards */
        .management-cards {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }

        .card {
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
            text-align: center;
            transition: transform 0.3s, box-shadow 0.3s;
            position: relative;
            overflow: hidden;
        }

        .card::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 5px;
            background: linear-gradient(90deg, #2c3e50, #4a6a8a);
            transition: height 0.3s;
        }

        .card:hover::before {
            height: 100%;
            opacity: 0.1;
        }

        .card:hover {
            transform: translateY(-5px);
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
        }

        .card i {
            font-size: 2.5em;
            color: #2c3e50;
            margin-bottom: 10px;
        }

        .card h3 {
            font-size: 1.4em;
            margin-bottom: 10px;
            color: #333;
        }

        .card p {
            font-size: 0.95em;
            color: #666;
            margin-bottom: 15px;
        }

        .button {
            display: inline-block;
            padding: 10px 20px;
            background: #4CAF50;
            color: white;
            text-decoration: none;
            border-radius: 5px;
            font-size: 1em;
            transition: background-color 0.3s, transform 0.2s;
        }

        .button:hover {
            background: #45a049;
            transform: scale(1.05);
        }

        /* Logout Button */
        .logout {
            position: absolute;
            top: 20px;
            right: 20px;
            background: #e74c3c;
        }

        .logout:hover {
            background: #c0392b;
        }

        /* Responsive Design */
        @media (max-width: 768px) {
            .container {
                padding: 0 10px;
            }

            nav ul {
                flex-direction: column;
                gap: 10px;
            }

            nav ul li a {
                display: block;
                padding: 10px;
            }

            .logout {
                position: static;
                margin: 20px auto;
                display: block;
                width: fit-content;
            }
        }
    </style>
</head>
<body>
    <header>
        <img src="image/DMUlog.png" alt="Markos University Logo">
        <p>Welcome, Admin!</p>
        <a href="logout.php" class="button logout"><i class="fas fa-sign-out-alt"></i> Logout</a>
    </header>

    <nav>
        <ul>
            <li><a href="admin_dashboard.php"><i class="fas fa-home"></i> Dashboard</a></li>
            <li><a href="register_department.php"><i class="fas fa-building"></i> Manage Departments</a></li>
            <li><a href="manage_rooms.php"><i class="fas fa-building"></i> Manage Buildings & Rooms</a></li>).
            <li><a href="set_academic_dates.php"><i class="fas fa-calendar-alt"></i> Academic Dates</a></li>
            <li><a href="manage_users.php"><i class="fas fa-users"></i> Manage Users</a></li>
            <li><a href="manage_feedback.php"><i class="fas fa-comment"></i> Manage Feedback</a></li>
        </ul>
    </nav>

    <div class="container">
        <!-- Stats Section -->
        <div class="stats">
            <div class="stat-card">
                <i class="fas fa-users"></i>
                <h3><?php echo $total_users; ?></h3>
                <p>Total Users</p>
            </div>
            <div class="stat-card">
                <i class="fas fa-building"></i>
                <h3><?php echo $total_depts; ?></h3>
                <p>Total Departments</p>
            </div>
            <div class="stat-card">
                <i class="fas fa-calendar-check"></i>
                <h3><?php echo $total_schedules; ?></h3>
                <p>Total Schedules</p>
            </div>
        </div>
    </div>
</body>
</html>