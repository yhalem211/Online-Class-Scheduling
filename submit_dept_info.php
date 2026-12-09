<?php
session_start();
if (!isset($_SESSION["user_id"]) || $_SESSION["role"] !== "dept_head") {
    header("Location: login.php");
    exit();
}

include 'database/db_connection.php';

$user_id = $conn->real_escape_string($_SESSION["user_id"]);

// Fetch the department ID for the logged-in dept head
$dept_query = "SELECT dept_id FROM departments WHERE head_id = '$user_id'";
$dept_result = $conn->query($dept_query);
if ($dept_result === false || $dept_result->num_rows == 0) {
    die("No department assigned to this Department Head.");
}
$department = $dept_result->fetch_assoc()['dept_id'];

// Handle batch submission
if (isset($_POST['submit_batch'])) {
    $batch_name = $conn->real_escape_string($_POST['batch_name']);
    $num_sections = (int)$_POST['num_sections'];
    $sql = "INSERT INTO batches (dept_id, batch_name, num_sections) VALUES ('$department', '$batch_name', '$num_sections')";
    if ($conn->query($sql)) {
        $batch_id = $conn->insert_id;
        for ($i = 1; $i <= $num_sections; $i++) {
            $section_name = "Section " . chr(64 + $i);
            $section_sql = "INSERT INTO sections (batch_id, section_name) VALUES ('$batch_id', '$section_name')";
            if (!$conn->query($section_sql)) {
                $error = "Error adding section $section_name: " . $conn->error;
                break;
            }
        }
        if (!isset($error)) {
            $success = "Batch and sections added successfully!";
        }
    } else {
        $error = "Error adding batch: " . $conn->error;
    }
}

// Handle batch edit
if (isset($_POST['edit_batch'])) {
    $batch_id = $conn->real_escape_string($_POST['batch_id']);
    $batch_name = $conn->real_escape_string($_POST['batch_name']);
    $num_sections = (int)$_POST['num_sections'];
    $sql = "UPDATE batches SET batch_name='$batch_name', num_sections='$num_sections' WHERE id='$batch_id' AND dept_id='$department'";
    if ($conn->query($sql)) {
        $success = "Batch updated successfully!";
    } else {
        $error = "Error updating batch: " . $conn->error;
    }
}

// Handle batch deletion
if (isset($_POST['delete_batch'])) {
    $batch_id = $conn->real_escape_string($_POST['batch_id']);
    // First, delete all sections associated with the batch
    $conn->query("DELETE FROM sections WHERE batch_id='$batch_id'");
    $sql = "DELETE FROM batches WHERE id='$batch_id' AND dept_id='$department'";
    if ($conn->query($sql)) {
        $success = "Batch deleted successfully!";
    } else {
        $error = "Cannot delete this batch because it is linked to course assignments. Please remove all associated course assignments before deleting the batch.";
    }
}

// Handle section submission (manual override)
if (isset($_POST['submit_sections'])) {
    $batch_id = $conn->real_escape_string($_POST['batch_id']);
    $section_names = $_POST['section_names'];
    $has_non_empty = false;
    foreach ($section_names as $name) {
        if (!empty(trim($name))) {
            $has_non_empty = true;
            break;
        }
    }
    if ($has_non_empty) {
        $conn->query("DELETE FROM sections WHERE batch_id='$batch_id'");
        foreach ($section_names as $name) {
            $name = $conn->real_escape_string(trim($name));
            if (!empty($name)) {
                $sql = "INSERT INTO sections (batch_id, section_name) VALUES ('$batch_id', '$name')";
                if (!$conn->query($sql)) {
                    $error = "Error adding section $name: " . $conn->error;
                }
            }
        }
        if (!isset($error)) {
            $success = "Sections updated successfully!";
        }
    } else {
        $error = "Please provide at least one non-empty section name.";
    }
}

// Fetch batches and sections for the department
$batches_result = $conn->query("SELECT * FROM batches WHERE dept_id='$department'");
$batches = $batches_result ? $batches_result->fetch_all(MYSQLI_ASSOC) : [];
$sections = [];
foreach ($batches as $batch) {
    $section_result = $conn->query("SELECT * FROM sections WHERE batch_id='{$batch['id']}'");
    $sections[$batch['id']] = $section_result ? $section_result->fetch_all(MYSQLI_ASSOC) : [];
}

$conn->close();
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Submit Department Information</title>
    <style>
        body {
            background: linear-gradient(135deg, #e6f0fa, #d3e0ea);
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
        h1, h2, h3 {
            color: #2c3e50; /* Changed to a darker color for better contrast */
            text-align: center;
            margin-bottom: 20px;
            font-weight: 600;
        }
        .success {
            color: #2ecc71;
            background: rgba(46, 204, 113, 0.1);
            padding: 10px;
            border-radius: 5px;
            text-align: center;
            margin-bottom: 20px;
            font-weight: 500;
        }
        .error {
            color: #e74c3c;
            background: rgba(231, 76, 60, 0.1);
            padding: 10px;
            border-radius: 5px;
            text-align: center;
            margin-bottom: 20px;
            font-weight: 500;
        }
        form {
            background: rgba(255, 255, 255, 0.95);
            padding: 20px;
            border-radius: 10px;
            margin: 20px 0;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
            transition: all 0.5s ease;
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
        button {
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
        button:hover {
            transform: translateY(-3px);
            box-shadow: 0 5px 15px rgba(46, 204, 113, 0.4);
        }
        .delete-btn {
            background: linear-gradient(45deg, #e74c3c, #c0392b);
        }
        .delete-btn:hover {
            box-shadow: 0 5px 15px rgba(231, 76, 60, 0.4);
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
        }
        tr {
            transition: background 0.3s ease;
        }
        tr:hover {
            background: #f1f4f8;
        }
        p {
            color: #7f8c8d;
            text-align: center;
        }
    </style>
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600&display=swap" rel="stylesheet">
</head>
<body>
    <header>
        <img src="image/markoslogo.jpg" alt="Logo" class="logo">
        <div>
            <h1>Submit Department Information</h1>
        </div>
        <nav>
            <a href="dept_head_dashboard.php">Back to Dashboard</a>
            <a href="logout.php" class="logout">Logout</a>
        </nav>
    </header>

    <div class="container">
        <h2>Manage Batches and Sections</h2>

        <?php if (isset($success)) echo "<p class='success'>$success</p>"; ?>
        <?php if (isset($error)) echo "<p class='error'>$error</p>"; ?>

        <!-- Batch Form -->
        <form method="post">
            <h3>Add New Batch</h3>
            <div class="form-group">
                <input type="text" name="batch_name" id="batch_name" placeholder=" " required>
                <label for="batch_name">Batch Name</label>
            </div>
            <div class="form-group">
                <input type="number" name="num_sections" id="num_sections" min="1" placeholder=" " required>
                <label for="num_sections">Number of Sections</label>
            </div>
            <button type="submit" name="submit_batch">Add Batch</button>
        </form>

        <!-- Batches and Sections -->
        <h3>Batches and Sections</h3>
        <div class="table-container">
            <?php if (!empty($batches)): ?>
                <table>
                    <tr>
                        <th>Batch Name</th>
                        <th>Sections</th>
                        <th>Actions</th>
                    </tr>
                    <?php foreach ($batches as $batch): ?>
                        <tr>
                            <td><?php echo htmlspecialchars($batch['batch_name']); ?></td>
                            <td>
                                <form method="post">
                                    <input type="hidden" name="batch_id" value="<?php echo $batch['id']; ?>">
                                    <?php for ($i = 0; $i < $batch['num_sections']; $i++): ?>
                                        <div class="form-group">
                                            <input type="text" name="section_names[]" id="section_<?php echo $batch['id'] . '_' . $i; ?>" 
                                                   value="<?php echo isset($sections[$batch['id']][$i]) ? htmlspecialchars($sections[$batch['id']][$i]['section_name']) : 'Section ' . chr(65 + $i); ?>" 
                                                   placeholder=" ">
                                            <label for="section_<?php echo $batch['id'] . '_' . $i; ?>">Section <?php echo $i + 1; ?></label>
                                        </div>
                                    <?php endfor; ?>
                                    <button type="submit" name="submit_sections">Update Sections</button>
                                </form>
                            </td>
                            <td>
                                <form method="post" style="display:inline;">
                                    <input type="hidden" name="batch_id" value="<?php echo $batch['id']; ?>">
                                    <input type="hidden" name="batch_name" value="<?php echo htmlspecialchars($batch['batch_name']); ?>">
                                    <input type="hidden" name="num_sections" value="<?php echo $batch['num_sections']; ?>">
                                    <button type="submit" name="edit_batch">Edit</button>
                                </form>
                                <form method="post" style="display:inline;">
                                    <input type="hidden" name="batch_id" value="<?php echo $batch['id']; ?>">
                                    <button type="submit" name="delete_batch" class="delete-btn" 
                                            onclick="return confirm('Are you sure? This will delete all sections too.');">Delete</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </table>
            <?php else: ?>
                <p>No batches added yet.</p>
            <?php endif; ?>
        </div>

        <!-- Edit Batch Popup -->
        <?php if (isset($_POST['edit_batch'])): ?>
            <script>
                window.onload = function() {
                    var form = document.createElement('form');
                    form.method = 'post';
                    form.innerHTML = `
                        <h3>Edit Batch</h3>
                        <input type="hidden" name="batch_id" value="<?php echo $_POST['batch_id']; ?>">
                        <div class="form-group">
                            <input type="text" name="batch_name" id="edit_batch_name" value="<?php echo $_POST['batch_name']; ?>" placeholder=" " required>
                            <label for="edit_batch_name">Batch Name</label>
                        </div>
                        <div class="form-group">
                            <input type="number" name="num_sections" id="edit_num_sections" value="<?php echo $_POST['num_sections']; ?>" min="1" placeholder=" " required>
                            <label for="edit_num_sections">Number of Sections</label>
                        </div>
                        <button type="submit" name="edit_batch">Update Batch</button>
                    `;
                    document.querySelector('.container').appendChild(form);
                }
            </script>
        <?php endif; ?>
    </div>
</body>
</html>