<?php
session_start();

// Check if user is logged in and has the admin role
if (!isset($_SESSION["user_id"]) || $_SESSION["role"] !== "admin") {
    header("Location: login.php");
    exit();
}

// Include database connection
include 'database/db_connection.php';

// Fetch existing department heads for the dropdown
$heads_result = $conn->query("SELECT user_id, full_name FROM users WHERE role = 'dept_head' AND (department_id IS NULL OR department_id NOT IN (SELECT dept_id FROM departments WHERE head_id IS NOT NULL))");
$department_heads = $heads_result ? $heads_result->fetch_all(MYSQLI_ASSOC) : [];

// Handle department submission
$success = '';
$error = '';
if ($_SERVER["REQUEST_METHOD"] == "POST") {
    if (isset($_POST['edit_dept'])) {
        $dept_id = $conn->real_escape_string($_POST['dept_id']);
        $dept_name = $conn->real_escape_string($_POST['dept_name']);
        $dept_code = $conn->real_escape_string($_POST['dept_code']);
        $head_id = $conn->real_escape_string($_POST['head_id']);
        
        // Fetch the current head_id to update the users table
        $current_head_query = $conn->query("SELECT head_id FROM departments WHERE dept_id = '$dept_id'");
        $current_head_id = $current_head_query->fetch_assoc()['head_id'];

        $sql = "UPDATE departments SET dept_name='$dept_name', dept_code='$dept_code', head_id='$head_id' WHERE dept_id='$dept_id'";
        if ($conn->query($sql)) {
            // Update department name in users table for associated dept_head
            $sql_update_user = "UPDATE users SET department='$dept_name', department_id='$dept_id' WHERE user_id='$head_id'";
            $conn->query($sql_update_user);
            // Clear department_id for the previous head if changed
            if ($current_head_id && $current_head_id != $head_id) {
                $conn->query("UPDATE users SET department_id = NULL WHERE user_id = '$current_head_id'");
            }
            $success = "Department updated successfully!";
        } else {
            $error = "Error updating department: An unexpected issue occurred.";
        }
    } elseif (isset($_POST['delete_dept'])) {
        $dept_id = $conn->real_escape_string($_POST['dept_id']);
        
        // Step 1: Clear department_id for ALL users associated with this department
        $conn->query("UPDATE users SET department_id = NULL, department = NULL WHERE department_id = '$dept_id'");
        
        // Step 2: Delete related sections and batches
        $conn->query("DELETE FROM sections WHERE batch_id IN (SELECT id FROM batches WHERE dept_id='$dept_id')");
        $conn->query("DELETE FROM batches WHERE dept_id='$dept_id'");
        
        // Step 3: Delete the department
        $sql = "DELETE FROM departments WHERE dept_id='$dept_id'";
        if ($conn->query($sql)) {
            $success = "Department deleted successfully!";
        } else {
            $error = "Cannot delete this department because it is linked to existing batches. Please delete all associated batches first before trying again.";
        }
    }
}

// Fetch all departments for display with their head names
$departments_result = $conn->query("SELECT d.*, u.full_name AS head_name FROM departments d LEFT JOIN users u ON d.head_id = u.user_id");
$departments = $departments_result ? $departments_result->fetch_all(MYSQLI_ASSOC) : [];

$conn->close();
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Register Department</title>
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

        .container {
            background-color: rgba(204, 255, 204, 0.8);
            max-width: 1200px;
            margin: 30px auto;
            padding: 0 20px;
        }

        .dept-form {
            margin-bottom: 20px;
        }

        .dept-form label {
            display: block;
            margin: 5px 0;
            font-weight: bold;
        }

        .dept-form input, .dept-form select {
            padding: 8px;
            margin: 5px 0;
            width: 100%;
            max-width: 300px;
            border: 1px solid #ddd;
            border-radius: 4px;
        }

        .dept-form button {
            padding: 8px 15px;
            background: #4CAF50;
            color: white;
            border: none;
            border-radius: 4px;
            cursor: pointer;
        }

        .dept-form button:hover {
            background: #45a049;
        }

        .dept-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
        }

        .dept-table th, .dept-table td {
            padding: 10px;
            border: 1px solid #ddd;
            text-align: left;
        }

        .dept-table th {
            background-color: #555;
            color: white;
        }

        .dept-table td button {
            padding: 5px 10px;
            margin: 0 5px;
            background: #4CAF50;
            color: white;
            border: none;
            border-radius: 4px;
            cursor: pointer;
        }

        .dept-table td button:hover {
            background: #45a049;
        }

        .dept-table td .delete-btn {
            background: #ff4444;
        }

        .dept-table td .delete-btn:hover {
            background: #c0392b;
        }

        .message {
            margin: 10px 0;
            padding: 10px;
            border-radius: 4px;
        }

        .success {
            color: green;
            background-color: #e0f7e0;
        }

        .error {
            color: red;
            background-color: #ffebee;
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

        .logout {
            position: absolute;
            top: 20px;
            right: 20px;
            background: #e74c3c;
        }

        .logout:hover {
            background: #c0392b;
        }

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
        <img src="image/markoslogo.jpg" alt="Markos University Logo">
        <p>Welcome, Admin!</p>
        <a href="logout.php" class="button logout"><i class="fas fa-sign-out-alt"></i> Logout</a>
    </header>

    <nav>
        <ul>
            <li><a href="admin_dashboard.php"><i class="fas fa-home"></i> Dashboard</a></li>
            <li><a href="register_department.php"><i class="fas fa-building"></i> Manage Departments</a></li>
        </ul>
    </nav>

    <div class="container">
        <h2>Register Department</h2>

        <?php if ($success) echo "<div class='message success'>$success</div>"; ?>
        <?php if ($error) echo "<div class='message error'>$error</div>"; ?>

        <!-- Departments Table -->
        <?php if (!empty($departments)): ?>
            <h3>Existing Departments</h3>
            <table class="dept-table">
                <tr>
                    <th>Department Name</th>
                    <th>Department Code</th>
                    <th>Department Head</th>
                    <th>Actions</th>
                </tr>
                <?php foreach ($departments as $dept): ?>
                    <tr>
                        <td><?php echo htmlspecialchars($dept['dept_name']); ?></td>
                        <td><?php echo htmlspecialchars($dept['dept_code']); ?></td>
                        <td><?php echo htmlspecialchars($dept['head_name'] ?: 'Not Assigned'); ?></td>
                        <td>
                            <form method="post" style="display:inline;">
                                <input type="hidden" name="dept_id" value="<?php echo $dept['dept_id']; ?>">
                                <input type="hidden" name="dept_name" value="<?php echo htmlspecialchars($dept['dept_name']); ?>">
                                <input type="hidden" name="dept_code" value="<?php echo htmlspecialchars($dept['dept_code']); ?>">
                                <input type="hidden" name="head_id" value="<?php echo $dept['head_id'] ?: ''; ?>">
                                <button type="submit" name="edit_dept">Edit</button>
                            </form>
                            <form method="post" style="display:inline;">
                                <input type="hidden" name="dept_id" value="<?php echo $dept['dept_id']; ?>">
                                <button type="submit" name="delete_dept" class="delete-btn" 
                                        onclick="return confirm('Are you sure? This will delete all batches and sections too.');">Delete</button>
                            </form>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </table>
        <?php else: ?>
            <p>No departments registered yet.</p>
        <?php endif; ?>

        <?php if (isset($_POST['edit_dept'])): ?>
            <div class="dept-form">
                <h3>Edit Department</h3>
                <form method="post">
                    <input type="hidden" name="dept_id" value="<?php echo $_POST['dept_id']; ?>">
                    <label>Department Name:</label>
                    <input type="text" name="dept_name" value="<?php echo $_POST['dept_name']; ?>" required>
                    <label>Department Code:</label>
                    <input type="text" name="dept_code" value="<?php echo $_POST['dept_code']; ?>" required>
                    <label>Assign Department Head:</label>
                    <select name="head_id" required>
                        <option value="">-- Select Department Head --</option>
                        <?php foreach ($department_heads as $head): ?>
                            <option value="<?php echo $head['user_id']; ?>" <?php echo ($_POST['head_id'] == $head['user_id']) ? 'selected' : ''; ?>>
                                <?php echo htmlspecialchars($head['full_name']); ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                    <button type="submit" name="edit_dept">Update Department</button>
                </form>
            </div>
        <?php endif; ?>
    </div>
</body>
</html>