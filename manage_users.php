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

// Fetch departments for the department dropdown
$departments_result = $conn->query("SELECT dept_id, dept_name FROM departments");
$departments = $departments_result ? $departments_result->fetch_all(MYSQLI_ASSOC) : [];

// Handle user creation
if (isset($_POST['create_user'])) {
    $employee_id = $conn->real_escape_string($_POST["employee_id"]);
    $username = $conn->real_escape_string($_POST["username"]);
    $email = $conn->real_escape_string($_POST["email"]);
    $full_name = $conn->real_escape_string($_POST["full_name"]);
    $role = $conn->real_escape_string($_POST["role"]);
    $password = password_hash($_POST["password"], PASSWORD_DEFAULT);
    $department_selection_type = $conn->real_escape_string($_POST["department_selection_type"]);
    $department_id = null;
    $dept_name = null;

    // Validate based on role
    if (!in_array($role, ['dept_head', 'admin'])) {
        $error = "Invalid role selected.";
    } else {
        if ($role === "dept_head") {
            if ($department_selection_type === "existing") {
                $department_id = $conn->real_escape_string($_POST["department_id"]);
                // Verify the selected department_id exists in the departments table
                $dept_check_query = "SELECT dept_id, dept_name FROM departments WHERE dept_id = '$department_id'";
                $dept_check_result = $conn->query($dept_check_query);
                if ($dept_check_result->num_rows === 0) {
                    $error = "Invalid department selected. Please choose a valid department.";
                } else {
                    $dept_row = $dept_check_result->fetch_assoc();
                    $dept_name = $dept_row['dept_name'];
                }
            } elseif ($department_selection_type === "new") {
                $new_dept_name = $conn->real_escape_string(trim($_POST["new_department_name"]));
                if (empty($new_dept_name)) {
                    $error = "Please provide a valid department name.";
                } else {
                    // Check if department already exists
                    $dept_exists_query = "SELECT dept_id FROM departments WHERE dept_name = '$new_dept_name'";
                    $dept_exists_result = $conn->query($dept_exists_query);
                    if ($dept_exists_result->num_rows > 0) {
                        $dept_row = $dept_exists_result->fetch_assoc();
                        $department_id = $dept_row['dept_id'];
                        $dept_name = $new_dept_name;
                    } else {
                        // Insert new department
                        $insert_dept_query = "INSERT INTO departments (dept_name, head_id) VALUES ('$new_dept_name', NULL)";
                        if ($conn->query($insert_dept_query) === TRUE) {
                            $department_id = $conn->insert_id;
                            $dept_name = $new_dept_name;
                        } else {
                            $error = "Error creating new department: " . $conn->error;
                        }
                    }
                }
            } else {
                $error = "Invalid department selection type.";
            }

            if (!isset($error) && empty($department_id)) {
                $error = "A department must be selected or created for the Department Head.";
            }
        } else {
            $department_id = null; // Admins don't need a department
            $dept_name = null;
        }

        if (!isset($error)) {
            // Check for duplicate email before insertion
            $email_check_query = "SELECT email FROM users WHERE email = '$email'";
            $email_check_result = $conn->query($email_check_query);
            if ($email_check_result->num_rows > 0) {
                $error = "An account with this email already exists. Please use a different email.";
            } else {
                // Insert the new user with the validated department_id (if applicable)
                $query = "INSERT INTO users (employee_id, username, email, full_name, password_hash, role, department_id, department, is_active) 
                          VALUES ('$employee_id', '$username', '$email', '$full_name', '$password', '$role', " . ($department_id ? "'$department_id'" : "NULL") . ", " . ($dept_name ? "'$dept_name'" : "NULL") . ", 1)";
                if ($conn->query($query) === TRUE) {
                    $success = "$role account created successfully!";
                    // Refresh departments list
                    $departments_result = $conn->query("SELECT dept_id, dept_name FROM departments");
                    $departments = $departments_result ? $departments_result->fetch_all(MYSQLI_ASSOC) : [];
                } else {
                    $error = "Error creating account: " . $conn->error;
                }
            }
        }
    }
}

// Handle user edit
if (isset($_POST['edit_user'])) {
    $user_id = $conn->real_escape_string($_POST['user_id']);
    $employee_id = $conn->real_escape_string($_POST["employee_id"]);
    $username = $conn->real_escape_string($_POST["username"]);
    $email = $conn->real_escape_string($_POST["email"]);
    $full_name = $conn->real_escape_string($_POST["full_name"]);
    $role = $conn->real_escape_string($_POST["role"]);
    $department_selection_type = $conn->real_escape_string($_POST["department_selection_type"]);
    $department_id = null;
    $dept_name = null;
    $password = !empty($_POST["password"]) ? password_hash($_POST["password"], PASSWORD_DEFAULT) : null;

    if (!in_array($role, ['dept_head', 'admin'])) {
        $error = "Invalid role selected.";
    } else {
        if ($role === "dept_head") {
            if ($department_selection_type === "existing") {
                $department_id = $conn->real_escape_string($_POST["department_id"]);
                $dept_check_query = "SELECT dept_id, dept_name FROM departments WHERE dept_id = '$department_id'";
                $dept_check_result = $conn->query($dept_check_query);
                if ($dept_check_result->num_rows === 0) {
                    $error = "Invalid department selected. Please choose a valid department.";
                } else {
                    $dept_row = $dept_check_result->fetch_assoc();
                    $dept_name = $dept_row['dept_name'];
                }
            } elseif ($department_selection_type === "new") {
                $new_dept_name = $conn->real_escape_string(trim($_POST["new_department_name"]));
                if (empty($new_dept_name)) {
                    $error = "Please provide a valid department name.";
                } else {
                    // Check if department already exists
                    $dept_exists_query = "SELECT dept_id FROM departments WHERE dept_name = '$new_dept_name'";
                    $dept_exists_result = $conn->query($dept_exists_query);
                    if ($dept_exists_result->num_rows > 0) {
                        $dept_row = $dept_exists_result->fetch_assoc();
                        $department_id = $dept_row['dept_id'];
                        $dept_name = $new_dept_name;
                    } else {
                        // Insert new department
                        $insert_dept_query = "INSERT INTO departments (dept_name, head_id) VALUES ('$new_dept_name', NULL)";
                        if ($conn->query($insert_dept_query) === TRUE) {
                            $department_id = $conn->insert_id;
                            $dept_name = $new_dept_name;
                        } else {
                            $error = "Error creating new department: " . $conn->error;
                        }
                    }
                }
            } else {
                $error = "Invalid department selection type.";
            }

            if (!isset($error) && empty($department_id)) {
                $error = "A department must be selected or created for the Department Head.";
            }
        } else {
            $department_id = null;
            $dept_name = null;
        }

        if (!isset($error)) {
            // Check for duplicate email before update (exclude the current user)
            $email_check_query = "SELECT email FROM users WHERE email = '$email' AND user_id != '$user_id'";
            $email_check_result = $conn->query($email_check_query);
            if ($email_check_result->num_rows > 0) {
                $error = "An account with this email already exists. Please use a different email.";
            } else {
                $update_query = "UPDATE users SET 
                                 employee_id = '$employee_id',
                                 username = '$username', 
                                 email = '$email', 
                                 full_name = '$full_name', 
                                 role = '$role',
                                 department_id = " . ($department_id ? "'$department_id'" : "NULL") . ",
                                 department = " . ($dept_name ? "'$dept_name'" : "NULL");
                if ($password) {
                    $update_query .= ", password_hash = '$password'";
                }
                $update_query .= " WHERE user_id = '$user_id'";

                if ($conn->query($update_query) === TRUE) {
                    $success = "User account updated successfully!";
                    // Refresh departments list
                    $departments_result = $conn->query("SELECT dept_id, dept_name FROM departments");
                    $departments = $departments_result ? $departments_result->fetch_all(MYSQLI_ASSOC) : [];
                } else {
                    $error = "Error updating account: " . $conn->error;
                }
            }
        }
    }
}

// Handle user deletion
if (isset($_POST['delete_user'])) {
    $user_id = $conn->real_escape_string($_POST['user_id']);
    $admin_id = $_SESSION["user_id"];
    $username_query = $conn->query("SELECT username FROM users WHERE user_id = '$user_id'");
    $username = $username_query->fetch_assoc()['username'];

    $sql = "DELETE FROM users WHERE user_id = '$user_id'";
    if ($conn->query($sql) === TRUE) {
        $conn->query("INSERT INTO user_deletion_logs (user_id, username, deleted_by) VALUES ('$user_id', '$username', '$admin_id')");
        $success = "User account deleted successfully!";
    } else {
        $error = "Cannot delete this user account because they are assigned as a Department Head. Please reassign or remove their Department Head role before deleting.";
    }
}

// Handle user activation/deactivation
if (isset($_POST['toggle_active'])) {
    $user_id = $conn->real_escape_string($_POST['user_id']);
    $is_active = $conn->real_escape_string($_POST['is_active']);
    $new_status = ($is_active == '1') ? '0' : '1'; // Toggle between 0 and 1
    $sql = "UPDATE users SET is_active = '$new_status' WHERE user_id = '$user_id'";
    if ($conn->query($sql) === TRUE) {
        $success = "User account status updated successfully!";
    } else {
        $error = "Error updating account status: " . $conn->error;
    }
}

// Fetch all users (dept_head and admin)
$users_result = $conn->query("SELECT u.*, d.dept_name FROM users u LEFT JOIN departments d ON u.department_id = d.dept_id WHERE u.role IN ('dept_head', 'admin')");
$users = $users_result ? $users_result->fetch_all(MYSQLI_ASSOC) : [];

$conn->close();
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Manage Users</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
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
            background-color: rgba(0, 205, 204, 0.8);
            max-width: 1200px;
            margin: 30px auto;
            padding: 0 20px;
        }

        .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 30px;
        }

        .header h1 {
            font-size: 2rem;
            color: #2c3e50;
        }

        .success, .error {
            padding: 15px;
            margin-bottom: 20px;
            border-radius: 5px;
            text-align: center;
        }

        .success {
            background-color: #d4edda;
            color: #155724;
        }

        .error {
            background-color: #f8d7da;
            color: #721c24;
        }

        .collapsible {
            background-color: #3498db;
            color: white;
            cursor: pointer;
            padding: 15px;
            border: none;
            text-align: left;
            outline: none;
            font-size: 1.2rem;
            border-radius: 5px;
            margin-bottom: 10px;
        }

        .collapsible:hover {
            background-color: #2980b9;
        }

        .content {
            padding: 20px;
            background-color: white;
            border-radius: 5px;
            box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
            margin-bottom: 20px;
            display: none;
        }

        .content.active {
            display: block;
        }

        form {
            display: flex;
            flex-direction: column;
            gap: 15px;
        }

        label {
            font-weight: 500;
            margin-bottom: 5px;
        }

        input[type="text"],
        input[type="email"],
        input[type="password"],
        select {
            padding: 10px;
            border: 1px solid #ddd;
            border-radius: 5px;
            font-size: 1rem;
            width: 100%;
            max-width: 400px;
        }

        button {
            padding: 10px;
            background-color: #1abc9c;
            color: white;
            border: none;
            border-radius: 5px;
            cursor: pointer;
            font-size: 1rem;
            transition: background-color 0.3s;
        }

        button:disabled {
            background-color: #cccccc;
            cursor: not-allowed;
        }

        button:hover:not(:disabled) {
            background-color: #16a085;
        }

        .delete-btn {
            background-color: #e74c3c;
        }

        .delete-btn:hover {
            background-color: #c0392b;
        }

        .toggle-btn {
            background-color: #f39c12;
        }

        .toggle-btn:hover {
            background-color: #e67e22;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            background-color: white;
            box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
            margin-top: 20px;
        }

        th, td {
            padding: 15px;
            text-align: left;
            border-bottom: 1px solid #ddd;
        }

        th {
            background-color: #2c3e50;
            color: white;
        }

        .action-btn {
            padding: 8px;
            border-radius: 5px;
            color: white;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            gap: 5px;
        }

        .edit-btn {
            background-color: #3498db;
        }

        .edit-btn:hover {
            background-color: #2980b9;
        }

        .delete-btn {
            background-color: #e74c3c;
        }

        .delete-btn:hover {
            background-color: #c0392b;
        }

        .modal {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-color: rgba(0, 0, 0, 0.5);
            justify-content: center;
            align-items: center;
        }

        .modal-content {
            background-color: white;
            padding: 20px;
            border-radius: 5px;
            width: 90%;
            max-width: 500px;
            position: relative;
        }

        .close-btn {
            position: absolute;
            top: 10px;
            right: 10px;
            font-size: 1.5rem;
            cursor: pointer;
            color: #333;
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

            .header h1 {
                font-size: 1.5rem;
            }

            table, th, td {
                font-size: 0.9rem;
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
            <li><a href="admin_dashboard.php"><i class="fas fa-tachometer-alt"></i> Back to Dashboard</a></li>
            <li><a href="logout.php"><i class="fas fa-sign-out-alt"></i> Logout</a></li>
        </ul>
    </nav>

    <div class="container">
        <div class="header">
            <h1>Manage Users</h1>
        </div>

        <?php if (isset($success)) echo "<p class='success'>$success</p>"; ?>
        <?php if (isset($error)) echo "<p class='error'>$error</p>"; ?>

        <!-- Create New User -->
        <button class="collapsible">Create New User <i class="fas fa-chevron-down"></i></button>
        <div class="content">
            <form method="post" id="createUserForm">
                <label for="employee_id">Employee ID:</label>
                <input type="text" name="employee_id" id="employee_id" required>
                <label for="username">Username:</label>
                <input type="text" name="username" id="username" required>
                <label for="email">Email:</label>
                <input type="email" name="email" id="email" required>
                <label for="full_name">Full Name:</label>
                <input type="text" name="full_name" id="full_name" required>
                <label for="password">Password:</label>
                <input type="password" name="password" id="password" required>
                <label for="role">Role:</label>
                <select name="role" id="role" required>
                    <option value="">-- Select Role --</option>
                    <option value="dept_head">Department Head</option>
                    <option value="admin">Admin</option>
                </select>
                <div id="department_selection">
                    <label for="department_selection_type">Department Selection Type:</label>
                    <select name="department_selection_type" id="department_selection_type">
                        <option value="existing">Select Existing Department</option>
                        <option value="new">Create New Department</option>
                    </select>
                    <div id="existing_department">
                        <label for="department_id">Department (Required for Department Head):</label>
                        <select name="department_id" id="department_id">
                            <option value="">-- Select Department --</option>
                            <?php foreach ($departments as $dept): ?>
                                <option value="<?php echo $dept['dept_id']; ?>">
                                    <?php echo htmlspecialchars($dept['dept_name']); ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                    <div id="new_department" style="display: none;">
                        <label for="new_department_name">New Department Name:</label>
                        <input type="text" name="new_department_name" id="new_department_name">
                    </div>
                </div>
                <button type="submit" name="create_user" id="createUserButton" disabled><i class="fas fa-plus"></i> Create Account</button>
            </form>
        </div>

        <!-- Users List -->
        <h2>Users List</h2>
        <?php if (!empty($users)): ?>
            <table>
                <thead>
                    <tr>
                        <th>User ID</th>
                        <th>Employee ID</th>
                        <th>Username</th>
                        <th>Email</th>
                        <th>Full Name</th>
                        <th>Role</th>
                        <th>Department</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($users as $user): ?>
                        <tr>
                            <td><?php echo $user['user_id']; ?></td>
                            <td><?php echo $user['employee_id']; ?></td>
                            <td><?php echo htmlspecialchars($user['username']); ?></td>
                            <td><?php echo htmlspecialchars($user['email']); ?></td>
                            <td><?php echo htmlspecialchars($user['full_name']); ?></td>
                            <td><?php echo ucfirst($user['role']); ?></td>
                            <td><?php echo htmlspecialchars($user['dept_name'] ?: 'N/A'); ?></td>
                            <td><?php echo $user['is_active'] ? 'Active' : 'Inactive'; ?></td>
                            <td>
                                <a href="#" class="action-btn edit-btn" 
                                   onclick="openEditModal(<?php echo $user['user_id']; ?>, '<?php echo htmlspecialchars($user['employee_id']); ?>', '<?php echo htmlspecialchars($user['username']); ?>', '<?php echo htmlspecialchars($user['email']); ?>', '<?php echo htmlspecialchars($user['full_name']); ?>', '<?php echo $user['role']; ?>', '<?php echo $user['department_id'] ?: ''; ?>', '<?php echo htmlspecialchars($user['dept_name'] ?: ''); ?>')">
                                    <i class="fas fa-edit"></i> Edit
                                </a>
                                <form method="post" style="display:inline;">
                                    <input type="hidden" name="user_id" value="<?php echo $user['user_id']; ?>">
                                    <input type="hidden" name="is_active" value="<?php echo $user['is_active']; ?>">
                                    <button type="submit" name="toggle_active" class="action-btn toggle-btn">
                                        <i class="fas fa-power-off"></i> <?php echo $user['is_active'] ? 'Deactivate' : 'Activate'; ?>
                                    </button>
                                </form>
                                <form method="post" style="display:inline;">
                                    <input type="hidden" name="user_id" value="<?php echo $user['user_id']; ?>">
                                    <button type="submit" name="delete_user" class="action-btn delete-btn" 
                                            onclick="return confirm('Are you sure you want to delete this user?');">
                                        <i class="fas fa-trash"></i> Delete
                                    </button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        <?php else: ?>
            <p>No users found.</p>
        <?php endif; ?>
    </div>

    <!-- Edit User Modal -->
    <div id="editUserModal" class="modal">
        <div class="modal-content">
            <span class="close-btn" onclick="closeEditModal()">×</span>
            <h3>Edit User</h3>
            <form method="post" id="editUserForm">
                <input type="hidden" name="user_id" id="modal_user_id">
                <label for="modal_employee_id">Employee ID:</label>
                <input type="text" name="employee_id" id="modal_employee_id" required>
                <label for="modal_username">Username:</label>
                <input type="text" name="username" id="modal_username" required>
                <label for="modal_email">Email:</label>
                <input type="email" name="email" id="modal_email" required>
                <label for="modal_full_name">Full Name:</label>
                <input type="text" name="full_name" id="modal_full_name" required>
                <label for="modal_password">New Password (optional):</label>
                <input type="password" name="password" id="modal_password" placeholder="Leave blank to keep current password">
                <label for="modal_role">Role:</label>
                <select name="role" id="modal_role" required>
                    <option value="">-- Select Role --</option>
                    <option value="dept_head">Department Head</option>
                    <option value="admin">Admin</option>
                </select>
                <div id="modal_department_selection">
                    <label for="modal_department_selection_type">Department Selection Type:</label>
                    <select name="department_selection_type" id="modal_department_selection_type">
                        <option value="existing">Select Existing Department</option>
                        <option value="new">Create New Department</option>
                    </select>
                    <div id="modal_existing_department">
                        <label for="modal_department_id">Department (Required for Department Head):</label>
                        <select name="department_id" id="modal_department_id">
                            <option value="">-- Select Department --</option>
                            <?php foreach ($departments as $dept): ?>
                                <option value="<?php echo $dept['dept_id']; ?>">
                                    <?php echo htmlspecialchars($dept['dept_name']); ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                    <div id="modal_new_department" style="display: none;">
                        <label for="modal_new_department_name">New Department Name:</label>
                        <input type="text" name="new_department_name" id="modal_new_department_name">
                    </div>
                </div>
                <button type="submit" name="edit_user"><i class="fas fa-edit"></i> Update Account</button>
            </form>
        </div>
    </div>

    <script>
        // Collapsible Sections
        const collapsibles = document.getElementsByClassName('collapsible');
        for (let i = 0; i < collapsibles.length; i++) {
            collapsibles[i].addEventListener('click', function() {
                this.classList.toggle('active');
                const content = this.nextElementSibling;
                if (content.style.display === 'block') {
                    content.style.display = 'none';
                } else {
                    content.style.display = 'block';
                }
            });
        }

        // Edit User Modal
        function openEditModal(userId, employeeId, username, email, fullName, role, departmentId, deptName) {
            document.getElementById('modal_user_id').value = userId;
            document.getElementById('modal_employee_id').value = employeeId;
            document.getElementById('modal_username').value = username;
            document.getElementById('modal_email').value = email;
            document.getElementById('modal_full_name').value = fullName;
            document.getElementById('modal_role').value = role;
            const modalDeptSelectionType = document.getElementById('modal_department_selection_type');
            const modalExistingDept = document.getElementById('modal_existing_department');
            const modalNewDept = document.getElementById('modal_new_department');
            const modalDeptSelect = document.getElementById('modal_department_id');
            const modalNewDeptInput = document.getElementById('modal_new_department_name');

            if (role === 'dept_head' && departmentId && deptName) {
                modalDeptSelectionType.value = 'existing';
                modalExistingDept.style.display = 'block';
                modalNewDept.style.display = 'none';
                modalDeptSelect.value = departmentId;
                modalNewDeptInput.value = '';
            } else {
                modalDeptSelectionType.value = 'existing';
                modalDeptSelect.value = '';
                modalNewDeptInput.value = '';
            }

            updateDepartmentSelectVisibility('modal_role', 'modal_department_selection');
            document.getElementById('editUserModal').style.display = 'flex';
        }

        function closeEditModal() {
            document.getElementById('editUserModal').style.display = 'none';
        }

        window.onclick = function(event) {
            const modal = document.getElementById('editUserModal');
            if (event.target == modal) {
                closeEditModal();
            }
        }

        // Function to show/hide department section based on role
        function updateDepartmentSelectVisibility(roleSelectId, deptSectionId) {
            const roleSelect = document.getElementById(roleSelectId);
            const deptSection = document.getElementById(deptSectionId);
            const deptLabel = deptSection.previousElementSibling;
            const deptSelectionType = document.getElementById(roleSelectId === 'role' ? 'department_selection_type' : 'modal_department_selection_type');
            const existingDept = document.getElementById(roleSelectId === 'role' ? 'existing_department' : 'modal_existing_department');
            const newDept = document.getElementById(roleSelectId === 'role' ? 'new_department' : 'modal_new_department');

            if (roleSelect.value === 'dept_head') {
                deptSection.style.display = 'block';
                deptLabel.style.display = 'block';
                deptSelectionType.value = 'existing';
                existingDept.style.display = 'block';
                newDept.style.display = 'none';
            } else {
                deptSection.style.display = 'none';
                deptLabel.style.display = 'none';
                deptSelectionType.value = 'existing';
                existingDept.style.display = 'block';
                newDept.style.display = 'none';
            }
        }

        // Function to toggle between existing and new department inputs
        function toggleDepartmentInput(selectionTypeId, existingDeptId, newDeptId, deptSelectId, newDeptInputId, createButtonId) {
            const selectionType = document.getElementById(selectionTypeId);
            const existingDept = document.getElementById(existingDeptId);
            const newDept = document.getElementById(newDeptId);
            const deptSelect = document.getElementById(deptSelectId);
            const newDeptInput = document.getElementById(newDeptInputId);
            const createButton = createButtonId ? document.getElementById(createButtonId) : null;
            const roleSelect = document.getElementById(createButtonId ? 'role' : 'modal_role');

            if (selectionType.value === 'existing') {
                existingDept.style.display = 'block';
                newDept.style.display = 'none';
                newDeptInput.required = false;
                deptSelect.required = true;
            } else {
                existingDept.style.display = 'none';
                newDept.style.display = 'block';
                deptSelect.required = false;
                newDeptInput.required = true;
                deptSelect.value = '';
            }

            if (createButton) {
                createButton.disabled = (roleSelect.value === "") || (roleSelect.value === 'dept_head' && selectionType.value === 'existing' && deptSelect.value === "") || (roleSelect.value === 'dept_head' && selectionType.value === 'new' && newDeptInput.value.trim() === "");
            }
        }

        document.addEventListener("DOMContentLoaded", function() {
            const createForm = document.querySelector("#createUserForm");
            const roleSelect = document.querySelector("#role");
            const departmentSelectionType = document.querySelector("#department_selection_type");
            const departmentSelect = document.querySelector("#department_id");
            const newDepartmentInput = document.querySelector("#new_department_name");
            const createButton = document.querySelector("#createUserButton");
            const passwordInput = document.querySelector("input[name='password']");

            // Show/hide department section based on role
            roleSelect.addEventListener("change", function() {
                updateDepartmentSelectVisibility('role', 'department_selection');
                toggleDepartmentInput('department_selection_type', 'existing_department', 'new_department', 'department_id', 'new_department_name', 'createUserButton');
                createButton.disabled = (this.value === "") || (this.value === 'dept_head' && departmentSelectionType.value === 'existing' && departmentSelect.value === "");
            });

            // Toggle between existing and new department inputs
            departmentSelectionType.addEventListener("change", function() {
                toggleDepartmentInput('department_selection_type', 'existing_department', 'new_department', 'department_id', 'new_department_name', 'createUserButton');
            });

            // Update create button state when department selection changes
            departmentSelect.addEventListener("change", function() {
                createButton.disabled = (roleSelect.value === "") || (roleSelect.value === 'dept_head' && departmentSelectionType.value === 'existing' && this.value === "");
            });

            // Update create button state when new department name changes
            newDepartmentInput.addEventListener("input", function() {
                createButton.disabled = (roleSelect.value === "") || (roleSelect.value === 'dept_head' && departmentSelectionType.value === 'new' && this.value.trim() === "");
            });

            if (createForm) {
                createForm.addEventListener("submit", function(event) {
                    const password = passwordInput.value;
                    if (password.length < 6) {
                        alert("Password must be at least 6 characters long!");
                        event.preventDefault();
                    }
                });
            }

            // For edit modal
            const modalRoleSelect = document.getElementById('modal_role');
            const modalDeptSelectionType = document.getElementById('modal_department_selection_type');
            modalRoleSelect.addEventListener("change", function() {
                updateDepartmentSelectVisibility('modal_role', 'modal_department_selection');
                toggleDepartmentInput('modal_department_selection_type', 'modal_existing_department', 'modal_new_department', 'modal_department_id', 'modal_new_department_name');
            });

            modalDeptSelectionType.addEventListener("change", function() {
                toggleDepartmentInput('modal_department_selection_type', 'modal_existing_department', 'modal_new_department', 'modal_department_id', 'modal_new_department_name');
            });
        });
    </script>
</body>
</html>