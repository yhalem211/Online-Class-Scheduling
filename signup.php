<?php
// Enable error reporting
ini_set('display_errors', 1);
error_reporting(E_ALL);

// Include database connection
include 'database/db_connection.php';

// Check if form is submitted
if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $employee_id = $conn->real_escape_string($_POST["employee_id"]);
    $username = $conn->real_escape_string($_POST["username"]);
    $email = $conn->real_escape_string($_POST["email"]);
    $full_name = $conn->real_escape_string($_POST["full_name"]);
    $password = password_hash($_POST["password"], PASSWORD_DEFAULT);
    $role = $conn->real_escape_string($_POST["role"]);
    $department = $conn->real_escape_string($_POST["department"] ?? '');

    $query = "INSERT INTO users (employee_id, username, email, full_name, password_hash, role, department) 
              VALUES ('$employee_id', '$username', '$email', '$full_name', '$password', '$role', '$department')";
    
    if ($conn->query($query) === TRUE) {
        echo "Account created successfully! <a href='login.php'>Login here</a>";
    } else {
        echo "Error: " . $conn->error;
    }
    
    $conn->close();
}
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Sign Up</title>
    <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600&display=swap" rel="stylesheet">
    <style>
        body {
            font-family: 'Montserrat', Arial, sans-serif;
            background: linear-gradient(135deg, #00c4cc, #8b5aed); /* Teal to purple gradient */
            display: flex;
            justify-content: center;
            align-items: center;
            height: 100vh;
            margin: 0;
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
            background: url('https://www.transparenttextures.com/patterns/white-diamond.png'); /* Subtle pattern overlay */
            opacity: 0.1;
            z-index: -1;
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
        input, select {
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
        input:focus, select:focus {
            outline: none;
            border-color: #ffcb77; /* Yellow-orange on focus */
            box-shadow: 0 0 8px rgba(255, 203, 119, 0.5);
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
    </style>
    <script>
        document.addEventListener("DOMContentLoaded", function() {
            const form = document.querySelector("form");
            form.addEventListener("submit", function(event) {
                const password = document.querySelector("input[name='password']").value;
                if (password.length < 6) {
                    alert("Password must be at least 6 characters long!");
                    event.preventDefault();
                }
            });
        });
    </script>
</head>
<body>
    <form action="signup.php" method="post">
        <h2>Sign Up</h2>
        <label>Employee ID:</label>
        <input type="text" name="employee_id" required><br>

        <label>Username:</label>
        <input type="text" name="username" required><br>

        <label>Email:</label>
        <input type="email" name="email" required><br>

        <label>Full Name:</label>
        <input type="text" name="full_name" required><br>

        <label>Password:</label>
        <input type="password" name="password" required><br>

        <label>Role:</label>
        <select name="role">
            <option value="admin">Admin</option>
            <option value="dept_head">Department Head</option>
        </select><br>

        <label>Department (optional):</label>
        <input type="text" name="department"><br>

        <button type="submit">Register</button>
    </form>
</body>
</html>