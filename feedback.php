<?php
include 'database/db_connection.php'; // Include your database connection

// Initialize variables for messages
$success = '';
$error = '';

// Handle form submission
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // Get form data
    $role = $conn->real_escape_string($_POST['role']);
    $name = $conn->real_escape_string($_POST['name']);
    $user_id = $conn->real_escape_string($_POST['id']);
    $feedback_message = $conn->real_escape_string($_POST['feedback_message']);

    // Validate form data
    if (empty($role) || empty($name) || empty($user_id) || empty($feedback_message)) {
        $error = "All fields are required.";
    } elseif (!in_array($role, ['Student', 'Instructor'])) {
        $error = "Invalid role selected.";
    } elseif ($role === 'Student' && !preg_match('/^STU-\d{5}$/', $user_id)) {
        $error = "Student ID must be in the format STU-12345.";
    } elseif ($role === 'Instructor' && !preg_match('/^EMP-\d{5}$/', $user_id)) {
        $error = "Employee ID must be in the format EMP-12345.";
    } else {
        // Insert feedback into the database
        $sql = "INSERT INTO feedback (role, name, user_id, feedback_message) 
                VALUES ('$role', '$name', '$user_id', '$feedback_message')";
        if ($conn->query($sql)) {
            $success = "Feedback submitted successfully!";
            // Clear form fields after successful submission
            $_POST = array();
        } else {
            $error = "Error submitting feedback: " . $conn->error;
        }
    }
}

$conn->close();
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Feedback Form</title>
    <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600&display=swap" rel="stylesheet">
    <style>
        body {
            font-family: 'Montserrat', Arial, sans-serif;
            margin: 0;
            padding: 0;
            background: linear-gradient(135deg, #ff6f61, #9b59b6); /* Coral to violet gradient */
            background-size: cover;
            background-position: center;
            background-repeat: no-repeat;
            min-height: 100vh;
            position: relative;
            overflow: hidden;
        }
        body::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: url('https://www.transparenttextures.com/patterns/white-diamond.png'); /* Subtle pattern */
            opacity: 0.1;
            z-index: -1;
        }
        header {
            background: linear-gradient(to right, #00c4cc, #2980b9); /* Teal to blue gradient */
            color: white;
            padding: 15px 0;
            text-align: center;
            box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
        }
        header img {
            max-width: 100px;
            transition: transform 0.3s ease;
        }
        header img:hover {
            transform: rotate(10deg);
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
            padding: 8px 15px;
            border-radius: 5px;
            transition: background-color 0.3s, transform 0.2s;
        }
        nav ul li a:hover {
            background-color: #ffcb77; /* Yellow-orange hover */
            color: #333;
            transform: translateY(-2px);
        }
        h2 {
            text-align: center;
            color: #fff;
            background: linear-gradient(to right, #ff6f61, #ffcb77); /* Gradient text */
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.2);
            margin-bottom: 20px;
            font-size: 2.2em;
        }
        form {
            background: rgba(255, 255, 255, 0.1); /* Glassmorphism effect */
            backdrop-filter: blur(10px);
            padding: 30px;
            border-radius: 15px;
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);
            border: 1px solid rgba(255, 255, 255, 0.3);
            width: 350px;
            margin: 40px auto;
            animation: formFadeIn 0.8s ease-in-out;
        }
        @keyframes formFadeIn {
            0% {
                opacity: 0;
                transform: scale(0.95);
            }
            100% {
                opacity: 1;
                transform: scale(1);
            }
        }
        label {
            display: block;
            margin: 10px 0 5px;
            color: #fff;
            font-weight: 500;
        }
        input, select, textarea {
            width: 100%;
            padding: 10px;
            margin-bottom: 15px;
            border: 2px solid #ff6f61; /* Coral border */
            border-radius: 8px;
            box-sizing: border-box;
            background: rgba(255, 255, 255, 0.9);
            color: #333;
            transition: border-color 0.3s, box-shadow 0.3s;
        }
        input:focus, select:focus, textarea:focus {
            outline: none;
            border-color: #ffcb77; /* Yellow-orange on focus */
            box-shadow: 0 0 8px rgba(255, 203, 119, 0.5);
        }
        textarea {
            resize: vertical;
            min-height: 100px;
        }
        button {
            width: 100%;
            padding: 12px;
            background: linear-gradient(to right, #ff6f61, #ffcb77); /* Gradient button */
            color: white;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 600;
            transition: transform 0.2s, box-shadow 0.3s;
        }
        button:hover {
            transform: translateY(-2px);
            box-shadow: 0 5px 15px rgba(255, 111, 97, 0.5);
        }
        .show-password {
            font-size: 0.9em;
            color: #fff;
            cursor: pointer;
            margin-top: -5px;
            text-align: right;
        }
        .success {
            color: #00cc00; /* Bright green */
            text-align: center;
            margin: 10px 0;
            background: rgba(255, 255, 255, 0.2);
            padding: 10px;
            border-radius: 5px;
            animation: fadeInMessage 0.5s ease;
        }
        .error {
            color: #ff3333; /* Bright red */
            text-align: center;
            margin: 10px 0;
            background: rgba(255, 255, 255, 0.2);
            padding: 10px;
            border-radius: 5px;
            animation: fadeInMessage 0.5s ease;
        }
        @keyframes fadeInMessage {
            0% {
                opacity: 0;
                transform: translateY(-10px);
            }
            100% {
                opacity: 1;
                transform: translateY(0);
            }
        }
    </style>
</head>
<body>
    <header>
        <img src="image/DMUlog.png" alt="Markos University Logo"  background: rgba(0, 255, 255, 0.2); >
        <nav>
            <ul>
                <li><a href="index.php">Home</a></li>
                <li><a href="public_schedule.php">View Schedule</a></li>
                <li><a href="login.php" target="_self">Login</a></li>
                <li><a href="signup.php">Sign Up</a></li>
                <li><a href="feedback.php">Give Feedback</a></li>
            </ul>
        </nav>
    </header>

    <form action="feedback.php" method="post">
        <h2>Feedback</h2>

        <!-- Display success or error message -->
        <?php if ($success): ?>
            <p class="success"><?php echo $success; ?></p>
        <?php endif; ?>
        <?php if ($error): ?>
            <p class="error"><?php echo $error; ?></p>
        <?php endif; ?>

        <!-- Role Selection -->
        <label for="role">Your Role:</label>
        <select name="role" id="role" required>
            <option value="">Select Role</option>
            <option value="Student" <?php echo isset($_POST['role']) && $_POST['role'] === 'Student' ? 'selected' : ''; ?>>Student</option>
            <option value="Instructor" <?php echo isset($_POST['role']) && $_POST['role'] === 'Instructor' ? 'selected' : ''; ?>>Instructor</option>
        </select>

        <!-- Name -->
        <label for="name">Name:</label>
        <input type="text" name="name" id="name" value="<?php echo isset($_POST['name']) ? htmlspecialchars($_POST['name']) : ''; ?>" required>

        <!-- ID -->
        <label for="id" id="id-label">ID:</label>
        <input type="text" name="id" id="id" value="<?php echo isset($_POST['id']) ? htmlspecialchars($_POST['id']) : ''; ?>" required placeholder="<?php echo isset($_POST['role']) && $_POST['role'] === 'Student' ? 'STU-12345' : (isset($_POST['role']) && $_POST['role'] === 'Instructor' ? 'EMP-12345' : 'Enter ID'); ?>">

        <!-- Feedback Message -->
        <label for="feedback_message">Feedback Message:</label>
        <textarea name="feedback_message" id="feedback_message" required><?php echo isset($_POST['feedback_message']) ? htmlspecialchars($_POST['feedback_message']) : ''; ?></textarea>

        <!-- Submit Button -->
        <button type="submit">Submit Feedback</button>
    </form>
</body>
</html>