<?php
session_start();
if (!isset($_SESSION["user_id"]) || $_SESSION["role"] !== "dept_head") {
    header("Location: login.php");
    exit();
}

include 'database/db_connection.php';

$user_id = $conn->real_escape_string($_SESSION["user_id"]);

// Fetch department for the logged-in dept head
$dept_query = "SELECT dept_id, dept_name FROM departments WHERE head_id = '$user_id'";
$dept_result = $conn->query($dept_query);
if ($dept_result === false || $dept_result->num_rows == 0) {
    die("No department assigned to this Department Head.");
}
$department = $dept_result->fetch_assoc();
$dept_id = $department['dept_id'];

// Fetch all batches for this department
$batches_query = "SELECT id, batch_name FROM batches WHERE dept_id = '$dept_id' ORDER BY batch_name";
$all_batches = $conn->query($batches_query)->fetch_all(MYSQLI_ASSOC);

// Fetch all courses (global)
$courses_query = "SELECT * FROM courses ORDER BY course_code";
$all_courses = $conn->query($courses_query)->fetch_all(MYSQLI_ASSOC);

// Fetch all instructors (global)
$instructors_query = "SELECT instructor_id, instructor_name FROM instructors ORDER BY instructor_name";
$all_instructors = $conn->query($instructors_query)->fetch_all(MYSQLI_ASSOC);

// Initialize success/error messages
$success = '';
$error = '';

// Handle course addition
if (isset($_POST['add_course'])) {
    $course_code = strtolower(trim($conn->real_escape_string($_POST['course_code'])));
    $course_title = $conn->real_escape_string($_POST['course_title']);
    $credit_hours = (int)$_POST['credit_hours'];
    $lecture_hours = (int)$_POST['lecture_hours'];
    $course_type = $conn->real_escape_string($_POST['course_type']);
    
    $check_duplicate = $conn->query("SELECT course_code FROM courses WHERE LOWER(TRIM(course_code)) = '$course_code'");
    if ($check_duplicate->num_rows > 0) {
        $error = "This course is already stored in the system.";
    } else {
        $sql = "INSERT INTO courses (course_code, course_title, credit_hours, lecture_hours, course_type) 
                VALUES ('$course_code', '$course_title', '$credit_hours', '$lecture_hours', '$course_type')";
        if ($conn->query($sql)) {
            $success = "Course added successfully!";
        } else {
            $error = "Error adding course: " . $conn->error;
        }
    }
}

// Handle course edit
if (isset($_POST['edit_course'])) {
    $course_id = $conn->real_escape_string($_POST['course_id']);
    $course_code = $conn->real_escape_string($_POST['course_code']);
    $course_title = $conn->real_escape_string($_POST['course_title']);
    $credit_hours = (int)$_POST['credit_hours'];
    $lecture_hours = (int)$_POST['lecture_hours'];
    $course_type = $conn->real_escape_string($_POST['course_type']);
    $sql = "UPDATE courses SET course_code='$course_code', course_title='$course_title', 
            credit_hours='$credit_hours', lecture_hours='$lecture_hours', course_type='$course_type' 
            WHERE course_id='$course_id'";
    if ($conn->query($sql)) {
        $success = "Course updated successfully!";
    } else {
        $error = "Error editing course: " . $conn->error;
    }
}

// Handle course deletion
if (isset($_POST['delete_course'])) {
    $course_id = $conn->real_escape_string($_POST['course_id']);
    $conn->query("DELETE FROM batch_course_assignments WHERE course_id='$course_id'");
    if ($conn->query("DELETE FROM courses WHERE course_id='$course_id'")) {
        $success = "Course deleted successfully!";
    } else {
        $error = "Error deleting course: " . $conn->error;
    }
}

// Handle course assignment to batch
if (isset($_POST['assign_course'])) {
    $batch_id = $conn->real_escape_string($_POST['batch_id']);
    $course_id = $conn->real_escape_string($_POST['course_id']);
    $sql = "INSERT IGNORE INTO batch_course_assignments (batch_id, course_id) VALUES ('$batch_id', '$course_id')";
    if ($conn->query($sql)) {
        $success = "Course assigned successfully!";
    } else {
        $error = "Error assigning course: " . $conn->error;
    }
}

// Handle course unassignment from batch
if (isset($_POST['unassign_course'])) {
    $batch_id = $conn->real_escape_string($_POST['batch_id']);
    $course_id = $conn->real_escape_string($_POST['course_id']);
    $sql = "DELETE FROM batch_course_assignments WHERE batch_id='$batch_id' AND course_id='$course_id'";
    if ($conn->query($sql)) {
        $success = "Course unassigned successfully!";
    } else {
        $error = "Error unassigning course: " . $conn->error;
    }
}

// Handle instructor addition
if (isset($_POST['add_instructor'])) {
    $instructor_name = strtolower(trim($conn->real_escape_string($_POST['instructor_name'])));
    
    $check_duplicate = $conn->query("SELECT instructor_name FROM instructors WHERE LOWER(TRIM(instructor_name)) = '$instructor_name'");
    if ($check_duplicate->num_rows > 0) {
        $error = "This instructor is already stored in the system.";
    } else {
        $sql = "INSERT INTO instructors (instructor_name) VALUES ('$instructor_name')";
        if ($conn->query($sql)) {
            $success = "Instructor added successfully!";
        } else {
            $error = "Error adding instructor: " . $conn->error;
        }
    }
}

// Handle instructor edit
if (isset($_POST['edit_instructor'])) {
    $instructor_id = $conn->real_escape_string($_POST['instructor_id']);
    $instructor_name = $conn->real_escape_string($_POST['instructor_name']);
    $sql = "UPDATE instructors SET instructor_name='$instructor_name' WHERE instructor_id='$instructor_id'";
    if ($conn->query($sql)) {
        $success = "Instructor updated successfully!";
    } else {
        $error = "Error editing instructor: " . $conn->error;
    }
}

// Handle instructor deletion
if (isset($_POST['delete_instructor'])) {
    $instructor_id = $conn->real_escape_string($_POST['instructor_id']);
    if ($conn->query("DELETE FROM instructors WHERE instructor_id='$instructor_id'")) {
        $success = "Instructor deleted successfully!";
    } else {
        $error = "Error deleting instructor: " . $conn->error;
    }
}

// Fetch assigned courses for each batch
$assigned_courses = [];
foreach ($all_batches as $batch) {
    $assigned_query = "SELECT c.* FROM courses c 
                       JOIN batch_course_assignments bc ON c.course_id = bc.course_id 
                       WHERE bc.batch_id = '{$batch['id']}'";
    $assigned_courses[$batch['id']] = $conn->query($assigned_query)->fetch_all(MYSQLI_ASSOC);
}

$conn->close();
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Manage Courses & Instructors</title>
    <style>
        body {
            background-color: #2c3e50;
            font-family: 'Poppins', sans-serif;
            margin: 0;
            padding: 0;
            color: #333;
            overflow-x: hidden;
        }
        header {
            background-color: #2c3e50;
            color: white;
            padding: 15px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
        }
        header img.logo {
            height: 50px;
            margin-left: 20px;
        }
        header h1 {
            margin: 0;
            font-size: 24px;
            flex-grow: 1;
            text-align: center;
        }
        header p {
            margin: 5px 0;
            font-size: 16px;
            text-align: center;
        }
        nav {
            margin: 10px 20px;
        }
        nav a {
            margin: 0 10px;
            padding: 10px 20px;
            background-color: #3498db;
            color: white;
            text-decoration: none;
            border-radius: 25px;
            transition: transform 0.3s ease, background-color 0.3s ease;
        }
        nav a:hover {
            background-color: #2980b9;
            transform: translateY(-3px);
        }
        .logout {
            background-color: #e74c3c;
        }
        .logout:hover {
            background-color: #c0392b;
        }
        .container {
            width: 90%;
            max-width: 1200px;
            margin: 40px auto;
            background: rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(10px);
            padding: 30px;
            border-radius: 15px;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
            border: 1px solid rgba(255, 255, 255, 0.18);
        }
        h2, h3, h4 {
            color: #ecf0f1;
            text-align: center;
            margin-bottom: 20px;
            font-weight: 600;
            font-weight: bold;
        }
        .success {
            color: #2ecc71;
            background: rgba(46, 204, 113, 0.1);
            padding: 10px;
            border-radius: 5px;
            text-align: center;
            margin-bottom: 20px;
            font-weight: 500;
            font-weight: bold;
        }
        .error {
            color: #e74c3c;
            background: rgba(231, 76, 60, 0.1);
            padding: 10px;
            border-radius: 5px;
            text-align: center;
            margin-bottom: 20px;
            font-weight: 500;
            font-weight: bold;
        }
        .toggle-btn {
            display: block;
            margin: 15px auto;
            padding: 12px 25px;
            background: linear-gradient(45deg, #3498db, #2980b9);
            color: white;
            border: none;
            border-radius: 25px;
            cursor: pointer;
            font-size: 16px;
            font-weight: 600;
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        .toggle-btn:hover {
            transform: translateY(-3px);
            box-shadow: 0 5px 15px rgba(52, 152, 219, 0.4);
        }
        form {
            display: none;
            background: rgba(255, 255, 255, 0.95);
            padding: 20px;
            border-radius: 10px;
            margin: 20px 0;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
            transition: all 0.5s ease;
        }
        .form-shown {
            display: block !important;
            opacity: 1;
            transform: translateY(0);
        }
        .form-group {
            position: relative;
            margin: 15px 0;
        }
        label {
            position: absolute;
            top: 12px;
            left: 15px;
            color: #7f8c8d;
            transition: all 0.3s ease;
            pointer-events: none;
        }
        input, select {
            width: 100%;
            max-width: 300px;
            padding: 12px 15px;
            border: 1px solid #dcdcdc;
            border-radius: 5px;
            font-size: 14px;
            background: #f9f9f9;
            transition: all 0.3s ease;
        }
        input:focus, select:focus {
            border-color: #3498db;
            background: #fff;
            box-shadow: 0 0 5px rgba(52, 152, 219, 0.3);
        }
        input:focus + label,
        input:not(:placeholder-shown) + label,
        select:focus + label,
        select:not(:placeholder-shown) + label {
            top: -10px;
            left: 10px;
            font-size: 12px;
            color: #3498db;
            background: white;
            padding: 0 5px;
        }
        button[type="submit"] {
            background: linear-gradient(45deg, #2ecc71, #27ae60);
            color: white;
            padding: 12px 25px;
            border: none;
            border-radius: 25px;
            cursor: pointer;
            font-size: 16px;
            font-weight: 600;
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        button[type="submit"]:hover {
            transform: translateY(-3px);
            box-shadow: 0 5px 15px rgba(46, 204, 113, 0.4);
        }
        .delete-btn {
            background: linear-gradient(45deg, #e74c3c, #c0392b);
        }
        .delete-btn:hover {
            box-shadow: 0 5px 15px rgba(231, 76, 60, 0.4);
        }
        .unassign-btn {
            background: linear-gradient(45deg, #f39c12, #e67e22);
        }
        .unassign-btn:hover {
            box-shadow: 0 5px 15px rgba(243, 156, 18, 0.4);
        }
        .hidden {
            display: none;
            opacity: 0;
            transform: translateY(20px);
        }
        .transition {
            transition: all 0.5s ease;
        }
        .table-container {
            background: rgba(255, 255, 255, 0.95);
            padding: 20px;
            border-radius: 10px;
            margin: 20px 0;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
        }
        th, td {
            padding: 15px;
            border: 1px solid #ecf0f1;
            text-align: center;
            color: #2c3e50;
        }
        th {
            background: linear-gradient(45deg, #34495e, #2c3e50);
            color: white;
            font-weight: 600;
            font-weight: bold;
        }
        tr {
            transition: background 0.3s ease;
        }
        tr:hover {
            background: #f1f4f8;
        }
        .search-input {
            width: 100%;
            max-width: 400px;
            padding: 12px 15px;
            margin: 10px 0;
            border: 1px solid #dcdcdc;
            border-radius: 5px;
            font-size: 14px;
            background: #f9f9f9;
            transition: all 0.3s ease;
        }
        .search-input:focus {
            border-color: #3498db;
            background: #fff;
            box-shadow: 0 0 5px rgba(52, 152, 219, 0.3);
        }
        p {
            color: #7f8c8d;
            text-align: center;
            font-weight: bold;
        }
    </style>
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600&display=swap" rel="stylesheet">
</head>
<body>
    <header>
        <img src="image/markoslogo.jpg" alt="Logo" class="logo">
        <div>
            <h1>Manage Courses & Instructors</h1>
            <p>Welcome, Department Head of <?php echo htmlspecialchars($department['dept_name']); ?>!</p>
        </div>
        <nav>
            <a href="dept_head_dashboard.php">Back to Dashboard</a>
            <a href="logout.php" class="logout">Logout</a>
        </nav>
    </header>

    <div class="container">
        <h2><strong>Manage Courses & Instructors</strong></h2>

        <?php if ($success) echo "<p class='success'><strong>$success</strong></p>"; ?>
        <?php if ($error) echo "<p class='error'><strong>$error</strong></p>"; ?>

        <!-- Toggle Add New Course Form -->
        <button class="toggle-btn" onclick="toggleForm('addCourseForm')"><strong>Add Course</strong></button>
        <form method="post" id="addCourseForm" style="display: none;">
            <h3><strong>Add New Course</strong></h3>
            <div class="form-group">
                <input type="text" name="course_code" id="course_code" placeholder=" " required>
                <label for="course_code"><strong>Course Code</strong></label>
            </div>
            <div class="form-group">
                <input type="text" name="course_title" id="course_title" placeholder=" " required>
                <label for="course_title"><strong>Course Title</strong></label>
            </div>
            <div class="form-group">
                <input type="number" name="credit_hours" id="credit_hours" min="1" placeholder=" " required>
                <label for="credit_hours"><strong>Credit Hours</strong></label>
            </div>
            <div class="form-group">
                <input type="number" name="lecture_hours" id="lecture_hours" min="1" placeholder=" " required>
                <label for="lecture_hours"><strong>Lecture Hours Per Week</strong></label>
            </div>
            <div class="form-group">
                <select name="course_type" id="course_type" required>
                    <option value="" disabled selected></option>
                    <option value="Lecture"><strong>Lecture</strong></option>
                    <option value="Lab"><strong>Lab</strong></option>
                    <option value="Both"><strong>Both</strong></option>
                </select>
                <label for="course_type"><strong>Course Type</strong></label>
            </div>
            <button type="submit" name="add_course" onclick="ensureFormVisible('addCourseForm')"><strong>Add Course</strong></button>
        </form>

        <!-- Toggle Assign Course to Batch Form -->
        <button class="toggle-btn" onclick="toggleForm('assignCourseForm')"><strong>Assign Course</strong></button>
        <form method="post" id="assignCourseForm" style="display: none;">
            <h3><strong>Assign Existing Course to Batch</strong></h3>
            <div class="form-group">
                <select name="batch_id" id="batch_id" required>
                    <option value="" disabled selected></option>
                    <?php foreach ($all_batches as $b): ?>
                        <option value="<?php echo $b['id']; ?>"><strong><?php echo htmlspecialchars($b['batch_name']); ?></strong></option>
                    <?php endforeach; ?>
                </select>
                <label for="batch_id"><strong>Batch</strong></label>
            </div>
            <div class="form-group">
                <select name="course_id" id="course_id" required>
                    <option value="" disabled selected></option>
                    <?php foreach ($all_courses as $c): ?>
                        <option value="<?php echo $c['course_id']; ?>">
                            <strong><?php echo htmlspecialchars($c['course_code'] . ' - ' . $c['course_title']); ?></strong>
                        </option>
                    <?php endforeach; ?>
                </select>
                <label for="course_id"><strong>Course</strong></label>
            </div>
            <button type="submit" name="assign_course" onclick="ensureFormVisible('assignCourseForm')"><strong>Assign Course</strong></button>
        </form>

        <!-- Toggle All Courses Table with Search -->
        <button class="toggle-btn" onclick="toggleTable('allCoursesTable')"><strong>Show All Courses</strong></button>
        <div id="allCoursesTable" class="table-container hidden transition">
            <h3><strong>All Courses</strong></h3>
            <input type="text" class="search-input" id="courseSearch" placeholder="Search courses..." onkeyup="searchTable('courseSearch', 'allCoursesTable')">
            <?php if (!empty($all_courses)): ?>
                <table>
                    <tr>
                        <th><strong>Course Code</strong></th>
                        <th><strong>Course Title</strong></th>
                        <th><strong>Credit Hours</strong></th>
                        <th><strong>Lecture Hours</strong></th>
                        <th><strong>Course Type</strong></th>
                        <th><strong>Actions</strong></th>
                    </tr>
                    <?php foreach ($all_courses as $c): ?>
                        <tr>
                            <td><strong><?php echo htmlspecialchars($c['course_code']); ?></strong></td>
                            <td><strong><?php echo htmlspecialchars($c['course_title']); ?></strong></td>
                            <td><strong><?php echo $c['credit_hours']; ?></strong></td>
                            <td><strong><?php echo $c['lecture_hours']; ?></strong></td>
                            <td><strong><?php echo htmlspecialchars($c['course_type']); ?></strong></td>
                            <td>
                                <form method="post" style="display:inline;">
                                    <input type="hidden" name="course_id" value="<?php echo $c['course_id']; ?>">
                                    <input type="hidden" name="course_code" value="<?php echo htmlspecialchars($c['course_code']); ?>">
                                    <input type="hidden" name="course_title" value="<?php echo htmlspecialchars($c['course_title']); ?>">
                                    <input type="hidden" name="credit_hours" value="<?php echo $c['credit_hours']; ?>">
                                    <input type="hidden" name="lecture_hours" value="<?php echo $c['lecture_hours']; ?>">
                                    <input type="hidden" name="course_type" value="<?php echo htmlspecialchars($c['course_type']); ?>">
                                    <button type="submit" name="edit_course"><strong>Edit</strong></button>
                                </form>
                                <form method="post" style="display:inline;">
                                    <input type="hidden" name="course_id" value="<?php echo $c['course_id']; ?>">
                                    <button type="submit" name="delete_course" class="delete-btn" 
                                            onclick="return confirm('Are you sure? This will remove it from all batches.');"><strong>Delete</strong></button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </table>
            <?php else: ?>
                <p><strong>No courses added yet.</strong></p>
            <?php endif; ?>
        </div>

        <!-- Toggle Add New Instructor Form -->
        <button class="toggle-btn" onclick="toggleForm('addInstructorForm')"><strong>Add Instructor</strong></button>
        <form method="post" id="addInstructorForm" style="display: none;">
            <h3><strong>Add New Instructor</strong></h3>
            <div class="form-group">
                <input type="text" name="instructor_name" id="instructor_name" placeholder=" " required>
                <label for="instructor_name"><strong>Instructor Name</strong></label>
            </div>
            <button type="submit" name="add_instructor" onclick="ensureFormVisible('addInstructorForm')"><strong>Add Instructor</strong></button>
        </form>

        <!-- Toggle All Instructors Table with Search -->
        <button class="toggle-btn" onclick="toggleTable('allInstructorsTable')"><strong>Show All Instructors</strong></button>
        <div id="allInstructorsTable" class="table-container hidden transition">
            <h3><strong>All Instructors</strong></h3>
            <input type="text" class="search-input" id="instructorSearch" placeholder="Search instructors..." onkeyup="searchTable('instructorSearch', 'allInstructorsTable')">
            <?php if (!empty($all_instructors)): ?>
                <table>
                    <tr>
                        <th><strong>Instructor Name</strong></th>
                        <th><strong>Actions</strong></th>
                    </tr>
                    <?php foreach ($all_instructors as $i): ?>
                        <tr>
                            <td><strong><?php echo htmlspecialchars($i['instructor_name']); ?></strong></td>
                            <td>
                                <form method="post" style="display:inline;">
                                    <input type="hidden" name="instructor_id" value="<?php echo $i['instructor_id']; ?>">
                                    <input type="hidden" name="instructor_name" value="<?php echo htmlspecialchars($i['instructor_name']); ?>">
                                    <button type="submit" name="edit_instructor"><strong>Edit</strong></button>
                                </form>
                                <form method="post" style="display:inline;">
                                    <input type="hidden" name="instructor_id" value="<?php echo $i['instructor_id']; ?>">
                                    <button type="submit" name="delete_instructor" class="delete-btn" 
                                            onclick="return confirm('Are you sure?');"><strong>Delete</strong></button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </table>
            <?php else: ?>
                <p><strong>No instructors added yet.</strong></p>
            <?php endif; ?>
        </div>

        <!-- Toggle Assigned Courses by Batch Table with Unassign Option -->
        <button class="toggle-btn" onclick="toggleTable('assignedCoursesTable')"><strong>Show Assigned Courses</strong></button>
        <div id="assignedCoursesTable" class="table-container hidden transition">
            <h3><strong>Assigned Courses by Batch</strong></h3>
            <?php foreach ($all_batches as $b): ?>
                <h4><strong><?php echo htmlspecialchars($b['batch_name']); ?></strong></h4>
                <?php if (!empty($assigned_courses[$b['id']])): ?>
                    <table>
                        <tr>
                            <th><strong>Course Code</strong></th>
                            <th><strong>Course Title</strong></th>
                            <th><strong>Credit Hours</strong></th>
                            <th><strong>Lecture Hours</strong></th>
                            <th><strong>Course Type</strong></th>
                            <th><strong>Actions</strong></th>
                        </tr>
                        <?php foreach ($assigned_courses[$b['id']] as $course): ?>
                            <tr>
                                <td><strong><?php echo htmlspecialchars($course['course_code']); ?></strong></td>
                                <td><strong><?php echo htmlspecialchars($course['course_title']); ?></strong></td>
                                <td><strong><?php echo $course['credit_hours']; ?></strong></td>
                                <td><strong><?php echo $course['lecture_hours']; ?></strong></td>
                                <td><strong><?php echo htmlspecialchars($course['course_type']); ?></strong></td>
                                <td>
                                    <form method="post" style="display:inline;">
                                        <input type="hidden" name="batch_id" value="<?php echo $b['id']; ?>">
                                        <input type="hidden" name="course_id" value="<?php echo $course['course_id']; ?>">
                                        <button type="submit" name="unassign_course" class="unassign-btn" 
                                                onclick="return confirm('Are you sure you want to unassign this course?');"><strong>Unassign</strong></button>
                                    </form>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </table>
                <?php else: ?>
                    <p><strong>No courses assigned yet.</strong></p>
                <?php endif; ?>
            <?php endforeach; ?>
        </div>
    </div>

    <!-- Edit Course Popup -->
    <?php if (isset($_POST['edit_course'])): ?>
        <script>
            window.onload = function() {
                var form = document.createElement('form');
                form.method = 'post';
                form.innerHTML = `
                    <h3><strong>Edit Course</strong></h3>
                    <input type="hidden" name="course_id" value="<?php echo $_POST['course_id']; ?>">
                    <div class="form-group">
                        <input type="text" name="course_code" id="edit_course_code" value="<?php echo $_POST['course_code']; ?>" placeholder=" " required>
                        <label for="edit_course_code"><strong>Course Code</strong></label>
                    </div>
                    <div class="form-group">
                        <input type="text" name="course_title" id="edit_course_title" value="<?php echo $_POST['course_title']; ?>" placeholder=" " required>
                        <label for="edit_course_title"><strong>Course Title</strong></label>
                    </div>
                    <div class="form-group">
                        <input type="number" name="credit_hours" id="edit_credit_hours" value="<?php echo $_POST['credit_hours']; ?>" min="1" placeholder=" " required>
                        <label for="edit_credit_hours"><strong>Credit Hours</strong></label>
                    </div>
                    <div class="form-group">
                        <input type="number" name="lecture_hours" id="edit_lecture_hours" value="<?php echo $_POST['lecture_hours']; ?>" min="1" placeholder=" " required>
                        <label for="edit_lecture_hours"><strong>Lecture Hours Per Week</strong></label>
                    </div>
                    <div class="form-group">
                        <select name="course_type" id="edit_course_type" required>
                            <option value="Lecture" <?php echo $_POST['course_type'] == 'Lecture' ? 'selected' : ''; ?>><strong>Lecture</strong></option>
                            <option value="Lab" <?php echo $_POST['course_type'] == 'Lab' ? 'selected' : ''; ?>><strong>Lab</strong></option>
                            <option value="Both" <?php echo $_POST['course_type'] == 'Both' ? 'selected' : ''; ?>><strong>Both</strong></option>
                        </select>
                        <label for="edit_course_type"><strong>Course Type</strong></label>
                    </div>
                    <button type="submit" name="edit_course"><strong>Update Course</strong></button>
                `;
                document.querySelector('.container').appendChild(form);
                form.classList.add('form-shown');
            }
        </script>
    <?php endif; ?>

    <!-- Edit Instructor Popup -->
    <?php if (isset($_POST['edit_instructor'])): ?>
        <script>
            window.onload = function() {
                var form = document.createElement('form');
                form.method = 'post';
                form.innerHTML = `
                    <h3><strong>Edit Instructor</strong></h3>
                    <input type="hidden" name="instructor_id" value="<?php echo $_POST['instructor_id']; ?>">
                    <div class="form-group">
                        <input type="text" name="instructor_name" id="edit_instructor_name" value="<?php echo $_POST['instructor_name']; ?>" placeholder=" " required>
                        <label for="edit_instructor_name"><strong>Instructor Name</strong></label>
                    </div>
                    <button type="submit" name="edit_instructor"><strong>Update Instructor</strong></button>
                `;
                document.querySelector('.container').appendChild(form);
                form.classList.add('form-shown');
            }
        </script>
    <?php endif; ?>

    <script>
        function toggleForm(id) {
            const form = document.getElementById(id);
            form.classList.toggle('form-shown');
        }

        function toggleTable(id) {
            const table = document.getElementById(id);
            table.classList.toggle('hidden');
            if (!table.classList.contains('hidden')) {
                table.style.opacity = '1';
                table.style.transform = 'translateY(0)';
            }
        }

        function ensureFormVisible(id) {
            const form = document.getElementById(id);
            if (!form.classList.contains('form-shown')) {
                form.classList.add('form-shown');
            }
        }

        function searchTable(searchId, tableId) {
            const input = document.getElementById(searchId);
            const filter = input.value.toLowerCase();
            const table = document.getElementById(tableId);
            const tr = table.getElementsByTagName('tr');

            for (let i = 1; i < tr.length; i++) {
                let found = false;
                const td = tr[i].getElementsByTagName('td');
                for (let j = 0; j < td.length; j++) {
                    const text = td[j].textContent || td[j].innerText;
                    if (text.toLowerCase().indexOf(filter) > -1) {
                        found = true;
                        break;
                    }
                }
                tr[i].style.display = found ? '' : 'none';
            }
        }

        // Redirect with delay if success message is present
        <?php if ($success): ?>
            setTimeout(function() {
                window.location.href = 'submit_course_instructor.php';
            }, 1500); // 1.5-second delay to show success message
        <?php endif; ?>
    </script>
</body>
</html>