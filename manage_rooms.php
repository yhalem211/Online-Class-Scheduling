<?php
session_start();

// Check if user is logged in and is an admin
if (!isset($_SESSION["user_id"]) || $_SESSION["role"] !== "admin") {
    header("Location: login.php");
    exit();
}

// Include database connection
include 'database/db_connection.php';

// Determine active tab
$active_tab = isset($_GET['tab']) ? $_GET['tab'] : 'rooms';

// Handle building operations
$building_success = '';
$building_error = '';
if ($_SERVER["REQUEST_METHOD"] == "POST" && $active_tab === 'buildings') {
    if (isset($_POST['add_building'])) {
        $building_name = strtolower(trim($conn->real_escape_string($_POST['building_name'])));
        $location = $conn->real_escape_string($_POST['location']);
        if (empty($building_name) || empty($location)) {
            $building_error = "All fields are required.";
        } else {
            $check_duplicate = $conn->query("SELECT building_name FROM buildings WHERE LOWER(TRIM(building_name)) = '$building_name'");
            if ($check_duplicate->num_rows > 0) {
                $building_error = "This building is already stored in the system.";
            } else {
                $sql = "INSERT INTO buildings (building_name, location) VALUES ('$building_name', '$location')";
                if ($conn->query($sql) === TRUE) {
                    $building_success = "Building added successfully!";
                } else {
                    $building_error = "Error adding building: " . $conn->error;
                }
            }
        }
    } elseif (isset($_POST['edit_building'])) {
        $building_id = $conn->real_escape_string($_POST['building_id']);
        $building_name = $conn->real_escape_string($_POST['building_name']);
        $location = $conn->real_escape_string($_POST['location']);
        if (empty($building_name) || empty($location)) {
            $building_error = "All fields are required.";
        } else {
            $sql = "UPDATE buildings SET building_name='$building_name', location='$location' WHERE id='$building_id'";
            if ($conn->query($sql) === TRUE) {
                $building_success = "Building updated successfully!";
            } else {
                $building_error = "Error updating building: " . $conn->error;
            }
        }
    } elseif (isset($_POST['delete_building'])) {
        $building_id = $conn->real_escape_string($_POST['building_id']);
        $check_query = "SELECT * FROM rooms WHERE building_id = '$building_id'";
        $check_result = $conn->query($check_query);
        if ($check_result && $check_result->num_rows > 0) {
            $building_error = "Cannot delete building: It is linked to one or more rooms.";
        } else {
            $sql = "DELETE FROM buildings WHERE id='$building_id'";
            if ($conn->query($sql) === TRUE) {
                $building_success = "Building deleted successfully!";
            } else {
                $building_error = "Error deleting building: " . $conn->error;
            }
        }
    }
}

// Handle room operations
$room_success = '';
$room_error = '';
if ($_SERVER["REQUEST_METHOD"] == "POST" && $active_tab === 'rooms') {
    if (isset($_POST['add_room'])) {
        $room_name = strtolower(trim($conn->real_escape_string($_POST['room_name'])));
        $building_id = $conn->real_escape_string($_POST['building_id']);
        $type = $conn->real_escape_string($_POST['type']);
        if (empty($room_name) || empty($building_id) || empty($type)) {
            $room_error = "All fields are required.";
        } else {
            $check_duplicate = $conn->query("SELECT room_name, building_id FROM rooms WHERE LOWER(TRIM(room_name)) = '$room_name' AND building_id = '$building_id'");
            if ($check_duplicate->num_rows > 0) {
                $room_error = "This room is already stored in the system.";
            } else {
                $sql = "INSERT INTO rooms (room_name, building_id, type) VALUES ('$room_name', '$building_id', '$type')";
                if ($conn->query($sql) === TRUE) {
                    $room_success = "Room added successfully!";
                } else {
                    $room_error = "Error adding room: " . $conn->error;
                }
            }
        }
    } elseif (isset($_POST['edit_room'])) {
        $room_id = $conn->real_escape_string($_POST['room_id']);
        $room_name = $conn->real_escape_string($_POST['room_name']);
        $building_id = $conn->real_escape_string($_POST['building_id']);
        $type = $conn->real_escape_string($_POST['type']);
        if (empty($room_name) || empty($building_id) || empty($type)) {
            $room_error = "All fields are required.";
        } else {
            $sql = "UPDATE rooms SET room_name='$room_name', building_id='$building_id', type='$type' WHERE id='$room_id'";
            if ($conn->query($sql) === TRUE) {
                $room_success = "Room updated successfully!";
            } else {
                $room_error = "Error updating room: " . $conn->error;
            }
        }
    } elseif (isset($_POST['delete_room'])) {
        $room_id = $conn->real_escape_string($_POST['room_id']);
        $check_query = "SELECT * FROM section_schedules WHERE room_id = '$room_id'";
        $check_result = $conn->query($check_query);
        if ($check_result && $check_result->num_rows > 0) {
            $room_error = "Cannot delete room: It is currently scheduled in one or more classes.";
        } else {
            $sql = "DELETE FROM rooms WHERE id='$room_id'";
            if ($conn->query($sql) === TRUE) {
                $room_success = "Room deleted successfully!";
            } else {
                $room_error = "Error deleting room: " . $conn->error;
            }
        }
    }
}

// Fetch data for both sections
$building_result = $conn->query("SELECT * FROM buildings");
if ($building_result === false) {
    $room_error = "Failed to fetch buildings: " . $conn->error;
    $buildings = [];
} else {
    $buildings = $building_result->fetch_all(MYSQLI_ASSOC);
}

$type_filter = isset($_GET['type']) ? $conn->real_escape_string($_GET['type']) : 'all';
$where_clause = $type_filter === 'all' ? '' : "WHERE r.type = '$type_filter'";
$rooms_query = "SELECT r.*, b.building_name FROM rooms r JOIN buildings b ON r.building_id = b.id $where_clause";
$rooms_result = $conn->query($rooms_query);
if ($rooms_result === false) {
    $room_error = "Failed to fetch rooms: " . $conn->error;
    $rooms = [];
} else {
    $rooms = $rooms_result->fetch_all(MYSQLI_ASSOC);
}

// Fetch buildings again for the buildings section table
$buildings_result = $conn->query("SELECT * FROM buildings");
if ($buildings_result === false) {
    $building_error = "Failed to fetch buildings: " . $conn->error;
    $buildings_for_table = [];
} else {
    $buildings_for_table = $buildings_result->fetch_all(MYSQLI_ASSOC);
}

// Close the database connection at the end
$conn->close();
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Manage Buildings and Rooms</title>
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

        /* Tabs */
        .tab-buttons {
            margin-bottom: 20px;
        }
        .tab-buttons button {
            padding: 10px 20px;
            background-color: #4CAF50;
            color: white;
            border: none;
            border-radius: 5px;
            cursor: pointer;
            margin-right: 10px;
        }
        .tab-buttons button:hover {
            background-color: #45a049;
        }
        .tab-buttons button.active {
            background-color: #2E7D32;
        }
 
        /* Forms and Tables */
        .form-section, .table-section {
            background-color: rgba(204, 255, 204, 0.8);
            display: none;
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
        }
        .form-section.active, .table-section.active {
            display: block;
        }
        label {
            display: block;
            margin: 10px 0 5px;
            font-weight: bold;
        }
        input, select {
            width: 100%;
            max-width: 300px;
            padding: 8px;
            margin-bottom: 10px;
            border: 1px solid #ccc;
            border-radius: 4px;
        }
        button {
            padding: 8px 15px;
            background-color: #4CAF50;
            color: white;
            border: none;
            border-radius: 4px;
            cursor: pointer;
        }
        button:hover {
            background-color: #45a049;
        }
        .delete-btn {
            background-color: #ff4444;
        }
        .delete-btn:hover {
            background-color: #c0392b;
        }
        .edit-btn {
            background-color: #FFA500;
        }
        .edit-btn:hover {
            background-color: #e68a00;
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
        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
        }
        th, td {
            padding: 10px;
            border: 1px solid #ddd;
            text-align: left;
        }
        th {
            background-color: #555;
            color: white;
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
            <li><a href="manage_rooms.php"><i class="fas fa-building"></i> Manage Buildings & Rooms</a></li>
        </ul>
    </nav>

    <div class="container">
        <!-- Tab Buttons -->
        <div class="tab-buttons">
            <button class="tablink <?php echo $active_tab === 'buildings' ? 'active' : ''; ?>" onclick="location.href='?tab=buildings'">Manage Buildings</button>
            <button class="tablink <?php echo $active_tab === 'rooms' ? 'active' : ''; ?>" onclick="location.href='?tab=rooms'">Manage Rooms</button>
        </div>

        <!-- Manage Buildings Section -->
        <div class="form-section <?php echo $active_tab === 'buildings' ? 'active' : ''; ?>">
            <?php if ($building_success) echo "<div class='message success'>$building_success</div>"; ?>
            <?php if ($building_error) echo "<div class='message error'>$building_error</div>"; ?>

            <h2>Manage Buildings</h2>
            <form method="post">
                <input type="hidden" name="building_id" id="building_id">
                <label for="building_name">Building Name:</label>
                <input type="text" id="building_name" name="building_name" required>
                <label for="location">Location:</label>
                <input type="text" id="location" name="location" required>
                <button type="submit" name="add_building" id="building_submit" class="button">Add Building</button>
            </form>

            <?php if (!empty($buildings_for_table)): ?>
                <table>
                    <tr>
                        <th>ID</th>
                        <th>Building Name</th>
                        <th>Location</th>
                        <th>Actions</th>
                    </tr>
                    <?php foreach ($buildings_for_table as $building): ?>
                        <tr>
                            <td><?php echo $building['id']; ?></td>
                            <td><?php echo htmlspecialchars($building['building_name']); ?></td>
                            <td><?php echo htmlspecialchars($building['location']); ?></td>
                            <td>
                                <button class="button edit-btn" onclick="editBuilding(
                                    '<?php echo $building['id']; ?>',
                                    '<?php echo addslashes($building['building_name']); ?>',
                                    '<?php echo addslashes($building['location']); ?>'
                                )">Edit</button>
                                <form method="post" style="display:inline;">
                                    <input type="hidden" name="building_id" value="<?php echo $building['id']; ?>">
                                    <button type="submit" name="delete_building" class="button delete-btn" 
                                            onclick="return confirm('Are you sure you want to delete this building?');">Delete</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </table>
            <?php else: ?>
                <p>No buildings registered yet.</p>
            <?php endif; ?>

            <?php if (isset($_POST['edit_building'])): ?>
                <script>
                    document.getElementById('building_id').value = '<?php echo $_POST['building_id']; ?>';
                    document.getElementById('building_name').value = '<?php echo addslashes($_POST['building_name']); ?>';
                    document.getElementById('location').value = '<?php echo addslashes($_POST['location']); ?>';
                    document.getElementById('building_submit').name = 'edit_building';
                    document.getElementById('building_submit').textContent = 'Update Building';
                </script>
            <?php endif; ?>
        </div>

        <!-- Manage Rooms Section -->
        <div class="form-section <?php echo $active_tab === 'rooms' ? 'active' : ''; ?>">
            <?php if ($room_success) echo "<div class='message success'>$room_success</div>"; ?>
            <?php if ($room_error) echo "<div class='message error'>$room_error</div>"; ?>

            <h2>Manage Rooms</h2>
            <form method="post">
                <input type="hidden" name="room_id" id="room_id">
                <label for="building_id">Building:</label>
                <select id="building_id" name="building_id" required>
                    <option value="">Select Building</option>
                    <?php foreach ($buildings as $building): ?>
                        <option value="<?php echo $building['id']; ?>"><?php echo htmlspecialchars($building['building_name']); ?></option>
                    <?php endforeach; ?>
                </select>
                <label for="room_name">Room Name:</label>
                <input type="text" id="room_name" name="room_name" required>
                <label for="type">Type:</label>
                <select id="type" name="type" required>
                    <option value="">Select Type</option>
                    <option value="Lab">Lab</option>
                    <option value="Regular">Regular</option>
                </select>
                <button type="submit" name="add_room" id="room_submit" class="button">Add Room</button>
            </form>

            <div class="filter">
                <form method="get">
                    <input type="hidden" name="tab" value="rooms">
                    <label>Filter by Type: </label>
                    <select name="type" onchange="this.form.submit()">
                        <option value="all" <?php echo $type_filter === 'all' ? 'selected' : ''; ?>>All</option>
                        <option value="Lab" <?php echo $type_filter === 'Lab' ? 'selected' : ''; ?>>Lab</option>
                        <option value="Regular" <?php echo $type_filter === 'Regular' ? 'selected' : ''; ?>>Regular</option>
                    </select>
                </form>
            </div>

            <?php if (!empty($rooms)): ?>
                <table>
                    <tr>
                        <th>ID</th>
                        <th>Building</th>
                        <th>Room Name</th>
                        <th>Type</th>
                        <th>Actions</th>
                    </tr>
                    <?php foreach ($rooms as $room): ?>
                        <tr>
                            <td><?php echo $room['id']; ?></td>
                            <td><?php echo htmlspecialchars($room['building_name']); ?></td>
                            <td><?php echo htmlspecialchars($room['room_name']); ?></td>
                            <td><?php echo htmlspecialchars($room['type']); ?></td>
                            <td>
                                <button class="button edit-btn" onclick="editRoom(
                                    '<?php echo $room['id']; ?>',
                                    '<?php echo $room['building_id']; ?>',
                                    '<?php echo addslashes($room['room_name']); ?>',
                                    '<?php echo $room['type']; ?>'
                                )">Edit</button>
                                <form method="post" style="display:inline;">
                                    <input type="hidden" name="room_id" value="<?php echo $room['id']; ?>">
                                    <button type="submit" name="delete_room" class="button delete-btn" 
                                            onclick="return confirm('Are you sure you want to delete this room?');">Delete</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </table>
            <?php else: ?>
                <p>No rooms found.</p>
            <?php endif; ?>

            <?php if (isset($_POST['edit_room'])): ?>
                <script>
                    document.getElementById('room_id').value = '<?php echo $_POST['room_id']; ?>';
                    document.getElementById('building_id').value = '<?php echo $_POST['building_id']; ?>';
                    document.getElementById('room_name').value = '<?php echo addslashes($_POST['room_name']); ?>';
                    document.getElementById('type').value = '<?php echo $_POST['type']; ?>';
                    document.getElementById('room_submit').name = 'edit_room';
                    document.getElementById('room_submit').textContent = 'Update Room';
                </script>
            <?php endif; ?>
        </div>
    </div>

    <script>
        function editBuilding(id, building_name, location) {
            document.getElementById('building_id').value = id;
            document.getElementById('building_name').value = building_name;
            document.getElementById('location').value = location;
            document.getElementById('building_submit').name = 'edit_building';
            document.getElementById('building_submit').textContent = 'Update Building';
        }

        function editRoom(id, building_id, room_name, type) {
            document.getElementById('room_id').value = id;
            document.getElementById('building_id').value = building_id;
            document.getElementById('room_name').value = room_name;
            document.getElementById('type').value = type;
            document.getElementById('room_submit').name = 'edit_room';
            document.getElementById('room_submit').textContent = 'Update Room';
        }
    </script>
</body>
</html>