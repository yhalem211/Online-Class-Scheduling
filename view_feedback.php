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

// Handle feedback deletion
if (isset($_POST['delete_feedback'])) {
    $feedback_id = $conn->real_escape_string($_POST['feedback_id']);
    $sql = "DELETE FROM feedback WHERE feedback_id = '$feedback_id'";
    if ($conn->query($sql) === TRUE) {
        $success = "Feedback deleted successfully!";
    } else {
        $error = "Error deleting feedback: " . $conn->error;
    }
}

// Handle marking feedback as read
if (isset($_POST['mark_read'])) {
    $feedback_id = $conn->real_escape_string($_POST['feedback_id']);
    $sql = "UPDATE feedback SET is_read = TRUE WHERE feedback_id = '$feedback_id'";
    if ($conn->query($sql) === TRUE) {
        $success = "Feedback marked as read!";
    } else {
        $error = "Error updating feedback: " . $conn->error;
    }
}

// Filter and sort feedback
$role_filter = isset($_GET['role']) ? $conn->real_escape_string($_GET['role']) : 'all';
$where_clause = $role_filter === 'all' ? '' : "WHERE u.role = '$role_filter'";
$sql = "SELECT f.*, u.username, u.role 
        FROM feedback f 
        JOIN users u ON f.user_id = u.user_id 
        $where_clause 
        ORDER BY f.submitted_at DESC";
$feedback_result = $conn->query($sql);
$feedbacks = $feedback_result ? $feedback_result->fetch_all(MYSQLI_ASSOC) : [];

$conn->close();
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>View Feedback</title>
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
        .filter {
            margin-bottom: 20px;
        }
        select {
            padding: 8px;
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
            background-color: #333;
            color: white;
        }
        .delete-button {
            background-color: #ff4444;
        }
        .read-button {
            background-color: #FFA500;
        }
        .read {
            background-color: #e0e0e0;
        }
    </style>
</head>
<body>
    <div class="container">
        <h2>View Feedback</h2>
        <a href="admin_dashboard.php" class="button" style="margin-bottom: 20px;">Back to Dashboard</a>

        <?php if (isset($error)) echo "<p class='error'>$error</p>"; ?>
        <?php if (isset($success)) echo "<p class='success'>$success</p>"; ?>

        <!-- Filter by Role -->
        <div class="filter">
            <form method="get">
                <label>Filter by Role: </label>
                <select name="role" onchange="this.form.submit()">
                    <option value="all" <?php echo $role_filter === 'all' ? 'selected' : ''; ?>>All</option>
                    <option value="student" <?php echo $role_filter === 'student' ? 'selected' : ''; ?>>Student</option>
                    <option value="instructor" <?php echo $role_filter === 'instructor' ? 'selected' : ''; ?>>Instructor</option>
                </select>
            </form>
        </div>

        <!-- Display feedback -->
        <?php if (!empty($feedbacks)): ?>
            <table>
                <tr>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Feedback</th>
                    <th>Submitted At</th>
                    <th>Status</th>
                    <th>Actions</th>
                </tr>
                <?php foreach ($feedbacks as $feedback): ?>
                <tr <?php echo $feedback['is_read'] ? 'class="read"' : ''; ?>>
                    <td><?php echo $feedback['username']; ?></td>
                    <td><?php echo $feedback['role']; ?></td>
                    <td><?php echo $feedback['feedback_text']; ?></td>
                    <td><?php echo $feedback['submitted_at']; ?></td>
                    <td><?php echo $feedback['is_read'] ? 'Read' : 'Unread'; ?></td>
                    <td>
                        <form method="post" style="display:inline;">
                            <input type="hidden" name="feedback_id" value="<?php echo $feedback['feedback_id']; ?>">
                            <button type="submit" name="delete_feedback" class="button delete-button" 
                                    onclick="return confirm('Are you sure you want to delete this feedback?');">Delete</button>
                        </form>
                        <?php if (!$feedback['is_read']): ?>
                        <form method="post" style="display:inline;">
                            <input type="hidden" name="feedback_id" value="<?php echo $feedback['feedback_id']; ?>">
                            <button type="submit" name="mark_read" class="button read-button">Mark as Read</button>
                        </form>
                        <?php endif; ?>
                    </td>
                </tr>
                <?php endforeach; ?>
            </table>
        <?php else: ?>
            <p>No feedback available.</p>
        <?php endif; ?>
    </div>
</body>
</html>