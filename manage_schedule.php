<?php
session_start();
if (!isset($_SESSION["user_id"]) || $_SESSION["role"] !== "dept_head") {
    header("Location: login.php");
    exit();
}

include 'database/db_connection.php';

$user_id = $conn->real_escape_string($_SESSION["user_id"]);

// Fetch departments for this dept head
$dept_query = "SELECT dept_id, dept_name FROM departments WHERE head_id = '$user_id'";
$dept_result = $conn->query($dept_query);
if ($dept_result === false) {
    die("Department query failed: " . $conn->error);
}
$departments = $dept_result->fetch_all(MYSQLI_ASSOC);

// Handle batch selection
$selected_batch_id = isset($_GET['batch_id']) ? $conn->real_escape_string($_GET['batch_id']) : null;

// Fetch batches for the dept head's departments
$batches_query = "SELECT b.id, b.batch_name, d.dept_name, d.dept_id 
                  FROM batches b 
                  LEFT JOIN departments d ON b.dept_id = d.dept_id 
                  WHERE d.head_id = '$user_id' OR d.head_id IS NULL";
$batches_result = $conn->query($batches_query);
if ($batches_result === false) {
    die("Batches query failed: " . $conn->error);
}
$batches = $batches_result->fetch_all(MYSQLI_ASSOC);

// Fetch courses assigned to the selected batch
$courses = [];
if ($selected_batch_id) {
    $courses_query = "SELECT c.* FROM courses c 
                      JOIN batch_course_assignments bc ON c.course_id = bc.course_id 
                      WHERE bc.batch_id = '$selected_batch_id'";
    $courses_result = $conn->query($courses_query);
    if ($courses_result === false) {
        die("Courses query failed: " . $conn->error);
    }
    $courses = $courses_result->fetch_all(MYSQLI_ASSOC);
}

$instructors_query = "SELECT * FROM instructors";
$instructors_result = $conn->query($instructors_query);
if ($instructors_result === false) {
    die("Instructors query failed: " . $conn->error);
}
$instructors = $instructors_result->fetch_all(MYSQLI_ASSOC);

$rooms_query = "SELECT r.id, r.room_name, r.type, b.building_name 
                FROM rooms r 
                JOIN buildings b ON r.building_id = b.id";
$rooms_result = $conn->query($rooms_query);
if ($rooms_result === false) {
    die("Rooms query failed: " . $conn->error);
}
$rooms = $rooms_result->fetch_all(MYSQLI_ASSOC);

// Fetch schedules and sections for the selected batch
$schedules = [];
$sections = [];
if ($selected_batch_id) {
    $schedules_query = "SELECT ss.*, s.section_name, c.course_code, c.course_title, c.course_type, ss.schedule_type, i.instructor_id, i.instructor_name, r.id as room_id, r.room_name, b.building_name 
                        FROM section_schedules ss 
                        JOIN sections s ON ss.section_id = s.id 
                        JOIN courses c ON ss.course_id = c.course_id 
                        JOIN instructors i ON ss.instructor_id = i.instructor_id 
                        JOIN rooms r ON ss.room_id = r.id 
                        JOIN buildings b ON r.building_id = b.id 
                        WHERE ss.batch_id = '$selected_batch_id'";
    $schedules_result = $conn->query($schedules_query);
    if ($schedules_result === false) {
        die("Schedules query failed: " . $conn->error);
    }
    $schedules = $schedules_result->fetch_all(MYSQLI_ASSOC);

    $sections_query = "SELECT * FROM sections WHERE batch_id = '$selected_batch_id'";
    $sections_result = $conn->query($sections_query);
    if ($sections_result === false) {
        die("Sections query failed: " . $conn->error);
    }
    $sections = $sections_result->fetch_all(MYSQLI_ASSOC);
}

// Handle schedule to edit
$edit_schedule = null;
if (isset($_GET['edit_schedule_id'])) {
    $edit_schedule_id = $conn->real_escape_string($_GET['edit_schedule_id']);
    $edit_query = "SELECT ss.*, s.section_name, c.course_code, c.course_title, c.course_type, ss.schedule_type, i.instructor_id, i.instructor_name, r.id as room_id, r.room_name, b.building_name 
                   FROM section_schedules ss 
                   JOIN sections s ON ss.section_id = s.id 
                   JOIN courses c ON ss.course_id = c.course_id 
                   JOIN instructors i ON ss.instructor_id = i.instructor_id 
                   JOIN rooms r ON ss.room_id = r.id 
                   JOIN buildings b ON r.building_id = b.id 
                   WHERE ss.section_schedule_id = '$edit_schedule_id'";
    $edit_result = $conn->query($edit_query);
    if ($edit_result && $edit_result->num_rows > 0) {
        $edit_schedule = $edit_result->fetch_assoc();
    } else {
        $error = "Schedule not found for editing.";
    }
}

// Handle schedule update
if (isset($_POST['update_schedule'])) {
    $schedule_id = $conn->real_escape_string($_POST['schedule_id']);
    $batch_id = $conn->real_escape_string($_POST['batch_id']);
    $section_id = $conn->real_escape_string($_POST['section_id']);
    $course_id = $conn->real_escape_string($_POST['course_id']);
    $instructor_id = $conn->real_escape_string($_POST['instructor_id']);
    $room_id = $conn->real_escape_string($_POST['room_id']);
    $day = $conn->real_escape_string($_POST['day']);
    $start_time = $conn->real_escape_string($_POST['start_time']);
    $end_time = $conn->real_escape_string($_POST['end_time']);
    $dept_id = $conn->real_escape_string($_POST['dept_id']);
    $schedule_type = $conn->real_escape_string($_POST['schedule_type']);
    $academic_date_id = 0;

    // Verify the course is assigned to the selected batch
    $course_batch_check = "SELECT * FROM batch_course_assignments bc 
                          WHERE bc.course_id = '$course_id' AND bc.batch_id = '$batch_id'";
    $course_batch_result = $conn->query($course_batch_check);
    if ($course_batch_result === false) {
        $error = "Error verifying course assignment: " . $conn->error;
    } elseif ($course_batch_result->num_rows == 0) {
        $error = "The selected course is not assigned to this batch.";
    }

    // Check for overlapping schedules for the same instructor across all departments
    if (!isset($error)) {
        $overlap_query = "SELECT ss.*, s.section_name, c.course_title, b.batch_name 
                         FROM section_schedules ss 
                         JOIN sections s ON ss.section_id = s.id 
                         JOIN courses c ON ss.course_id = c.course_id 
                         JOIN batches b ON ss.batch_id = b.id 
                         WHERE ss.instructor_id = '$instructor_id' 
                         AND ss.day = '$day' 
                         AND ss.section_schedule_id != '$schedule_id'
                         AND (
                             (ss.start_time <= '$start_time' AND ss.end_time > '$start_time') OR 
                             (ss.start_time < '$end_time' AND ss.end_time >= '$end_time') OR 
                             (ss.start_time >= '$start_time' AND ss.end_time <= '$end_time')
                         )";
        $overlap_result = $conn->query($overlap_query);
        if ($overlap_result === false) {
            $error = "Error checking for instructor overlaps: " . $conn->error;
        } elseif ($overlap_result->num_rows > 0) {
            $error = "This instructor is already scheduled for another class during this time on $day.";
        }
    }

    // Check for room availability
    if (!isset($error)) {
        $room_overlap_query = "SELECT ss.*, s.section_name, c.course_title, b.batch_name 
                              FROM section_schedules ss 
                              JOIN sections s ON ss.section_id = s.id 
                              JOIN courses c ON ss.course_id = c.course_id 
                              JOIN batches b ON ss.batch_id = b.id 
                              WHERE ss.room_id = '$room_id' 
                              AND ss.day = '$day' 
                              AND ss.batch_id = '$batch_id'
                              AND ss.section_schedule_id != '$schedule_id'
                              AND (
                                  (ss.start_time <= '$start_time' AND ss.end_time > '$start_time') OR 
                                  (ss.start_time < '$end_time' AND ss.end_time >= '$end_time') OR 
                                  (ss.start_time >= '$start_time' AND ss.end_time <= '$end_time')
                              )";
        $room_overlap_result = $conn->query($room_overlap_query);
        if ($room_overlap_result === false) {
            $error = "Error checking for room overlaps: " . $conn->error;
        } elseif ($room_overlap_result->num_rows > 0) {
            $error = "This room is already booked during this time on $day in this batch.";
        }
    }

    // Check room type compatibility
    if (!isset($error)) {
        $room_type_query = "SELECT type FROM rooms WHERE id = '$room_id'";
        $room_type_result = $conn->query($room_type_query);
        if ($room_type_result && $room_type_result->num_rows > 0) {
            $room_type = $room_type_result->fetch_assoc()['type'];
            if ($schedule_type === 'Lab' && $room_type !== 'Lab') {
                $error = "A Lab schedule must be assigned to a Lab room.";
            } elseif ($schedule_type === 'Lecture' && $room_type === 'Lab') {
                $warning = "A Lecture schedule is being assigned to a Lab room. This is allowed but may not be optimal.";
            }
        }
    }

    // Check scheduling constraints for the section and course
    if (!isset($error)) {
        $lecture_check_query = "SELECT * FROM section_schedules 
                               WHERE section_id = '$section_id' 
                               AND course_id = '$course_id' 
                               AND schedule_type = 'Lecture' 
                               AND section_schedule_id != '$schedule_id'";
        $lecture_check_result = $conn->query($lecture_check_query);
        if ($lecture_check_result === false) {
            $error = "Error checking lecture schedules: " . $conn->error;
        } elseif ($schedule_type === 'Lecture' && $lecture_check_result->num_rows > 0) {
            $error = "This section already has a lecture scheduled for this course this week.";
        }

        if (!isset($error)) {
            $lab_check_query = "SELECT * FROM section_schedules 
                               WHERE section_id = '$section_id' 
                               AND course_id = '$course_id' 
                               AND schedule_type = 'Lab' 
                               AND section_schedule_id != '$schedule_id'";
            $lab_check_result = $conn->query($lab_check_query);
            if ($lab_check_result === false) {
                $error = "Error checking lab schedules: " . $conn->error;
            } elseif ($schedule_type === 'Lab' && $lab_check_result->num_rows > 0) {
                $error = "This section already has a lab scheduled for this course this week.";
            } elseif ($lab_check_result->num_rows > 0 && $schedule_type === 'Lecture') {
                // Check for time overlap if on the same day
                while ($existing_lab = $lab_check_result->fetch_assoc()) {
                    if ($existing_lab['day'] === $day) {
                        // Check for time overlap
                        if (
                            ($existing_lab['start_time'] <= $start_time && $existing_lab['end_time'] > $start_time) ||
                            ($existing_lab['start_time'] < $end_time && $existing_lab['end_time'] >= $end_time) ||
                            ($existing_lab['start_time'] >= $start_time && $existing_lab['end_time'] <= $end_time)
                        ) {
                            $error = "The lecture time slot overlaps with the lab time slot on $day.";
                        }
                    }
                }
            } elseif ($lecture_check_result->num_rows > 0 && $schedule_type === 'Lab') {
                // Check for time overlap if on the same day
                while ($existing_lecture = $lecture_check_result->fetch_assoc()) {
                    if ($existing_lecture['day'] === $day) {
                        // Check for time overlap
                        if (
                            ($existing_lecture['start_time'] <= $start_time && $existing_lecture['end_time'] > $start_time) ||
                            ($existing_lecture['start_time'] < $end_time && $existing_lecture['end_time'] >= $end_time) ||
                            ($existing_lecture['start_time'] >= $start_time && $existing_lecture['end_time'] <= $end_time)
                        ) {
                            $error = "The lab time slot overlaps with the lecture time slot on $day.";
                        }
                    }
                }
            }
        }
    }

    // Proceed with update if no errors
    if (!isset($error)) {
        $sql = "UPDATE section_schedules 
                SET section_id = '$section_id', 
                    course_id = '$course_id', 
                    instructor_id = '$instructor_id', 
                    room_id = '$room_id', 
                    day = '$day', 
                    start_time = '$start_time', 
                    end_time = '$end_time',
                    schedule_type = '$schedule_type'
                WHERE section_schedule_id = '$schedule_id'";
        if ($conn->query($sql)) {
            $success = "Schedule updated successfully!";
            if (isset($warning)) {
                $success .= " Warning: " . $warning;
            }
            // Refresh schedules
            $schedules_query = "SELECT ss.*, s.section_name, c.course_code, c.course_title, c.course_type, ss.schedule_type, i.instructor_id, i.instructor_name, r.id as room_id, r.room_name, b.building_name 
                                FROM section_schedules ss 
                                JOIN sections s ON ss.section_id = s.id 
                                JOIN courses c ON ss.course_id = c.course_id 
                                JOIN instructors i ON ss.instructor_id = i.instructor_id 
                                JOIN rooms r ON ss.room_id = r.id 
                                JOIN buildings b ON r.building_id = b.id 
                                WHERE ss.batch_id = '$selected_batch_id'";
            $schedules_result = $conn->query($schedules_query);
            $schedules = $schedules_result->fetch_all(MYSQLI_ASSOC);
            $edit_schedule = null;
        } else {
            $error = "Error updating schedule: " . $conn->error;
        }
    }
}

// Handle schedule submission (for adding new schedules)
if (isset($_POST['add_schedule'])) {
    $batch_id = $conn->real_escape_string($_POST['batch_id']);
    $section_id = $conn->real_escape_string($_POST['section_id']);
    $course_id = $conn->real_escape_string($_POST['course_id']);
    $instructor_id = $conn->real_escape_string($_POST['instructor_id']);
    $room_id = $conn->real_escape_string($_POST['room_id']);
    $day = $conn->real_escape_string($_POST['day']);
    $start_time = $conn->real_escape_string($_POST['start_time']);
    $end_time = $conn->real_escape_string($_POST['end_time']);
    $dept_id = $conn->real_escape_string($_POST['dept_id']);
    $schedule_type = $conn->real_escape_string($_POST['schedule_type']);
    $academic_date_id = 0;

    // Verify the course is assigned to the selected batch
    $course_batch_check = "SELECT * FROM batch_course_assignments bc 
                          WHERE bc.course_id = '$course_id' AND bc.batch_id = '$batch_id'";
    $course_batch_result = $conn->query($course_batch_check);
    if ($course_batch_result === false) {
        $error = "Error verifying course assignment: " . $conn->error;
    } elseif ($course_batch_result->num_rows == 0) {
        $error = "The selected course is not assigned to this batch.";
    }

    // Check for overlapping schedules for the same instructor across all departments
    if (!isset($error)) {
        $overlap_query = "SELECT ss.*, s.section_name, c.course_title, b.batch_name 
                         FROM section_schedules ss 
                         JOIN sections s ON ss.section_id = s.id 
                         JOIN courses c ON ss.course_id = c.course_id 
                         JOIN batches b ON ss.batch_id = b.id 
                         WHERE ss.instructor_id = '$instructor_id' 
                         AND ss.day = '$day' 
                         AND (
                             (ss.start_time <= '$start_time' AND ss.end_time > '$start_time') OR 
                             (ss.start_time < '$end_time' AND ss.end_time >= '$end_time') OR 
                             (ss.start_time >= '$start_time' AND ss.end_time <= '$end_time')
                         )";
        $overlap_result = $conn->query($overlap_query);
        if ($overlap_result === false) {
            $error = "Error checking for instructor overlaps: " . $conn->error;
        } elseif ($overlap_result->num_rows > 0) {
            $error = "This instructor is already scheduled for another class during this time on $day.";
        }
    }

    // Check for room availability
    if (!isset($error)) {
        $room_overlap_query = "SELECT ss.*, s.section_name, c.course_title, b.batch_name 
                              FROM section_schedules ss 
                              JOIN sections s ON ss.section_id = s.id 
                              JOIN courses c ON ss.course_id = c.course_id 
                              JOIN batches b ON ss.batch_id = b.id 
                              WHERE ss.room_id = '$room_id' 
                              AND ss.day = '$day' 
                              AND ss.batch_id = '$batch_id'
                              AND (
                                  (ss.start_time <= '$start_time' AND ss.end_time > '$start_time') OR 
                                  (ss.start_time < '$end_time' AND ss.end_time >= '$end_time') OR 
                                  (ss.start_time >= '$start_time' AND ss.end_time <= '$end_time')
                              )";
        $room_overlap_result = $conn->query($room_overlap_query);
        if ($room_overlap_result === false) {
            $error = "Error checking for room overlaps: " . $conn->error;
        } elseif ($room_overlap_result->num_rows > 0) {
            $error = "This room is already booked during this time on $day in this batch.";
        }
    }

    // Check room type compatibility
    if (!isset($error)) {
        $room_type_query = "SELECT type FROM rooms WHERE id = '$room_id'";
        $room_type_result = $conn->query($room_type_query);
        if ($room_type_result && $room_type_result->num_rows > 0) {
            $room_type = $room_type_result->fetch_assoc()['type'];
            if ($schedule_type === 'Lab' && $room_type !== 'Lab') {
                $error = "A Lab schedule must be assigned to a Lab room.";
            } elseif ($schedule_type === 'Lecture' && $room_type === 'Lab') {
                $warning = "A Lecture schedule is being assigned to a Lab room. This is allowed but may not be optimal.";
            }
        }
    }

    // Check scheduling constraints for the section and course
    if (!isset($error)) {
        $lecture_check_query = "SELECT * FROM section_schedules 
                               WHERE section_id = '$section_id' 
                               AND course_id = '$course_id' 
                               AND schedule_type = 'Lecture'";
        $lecture_check_result = $conn->query($lecture_check_query);
        if ($lecture_check_result === false) {
            $error = "Error checking lecture schedules: " . $conn->error;
        } elseif ($schedule_type === 'Lecture' && $lecture_check_result->num_rows > 0) {
            $error = "This section already has a lecture scheduled for this course this week.";
        }

        if (!isset($error)) {
            $lab_check_query = "SELECT * FROM section_schedules 
                               WHERE section_id = '$section_id' 
                               AND course_id = '$course_id' 
                               AND schedule_type = 'Lab'";
            $lab_check_result = $conn->query($lab_check_query);
            if ($lab_check_result === false) {
                $error = "Error checking lab schedules: " . $conn->error;
            } elseif ($schedule_type === 'Lab' && $lab_check_result->num_rows > 0) {
                $error = "This section already has a lab scheduled for this course this week.";
            } elseif ($lab_check_result->num_rows > 0 && $schedule_type === 'Lecture') {
                // Check for time overlap if on the same day
                while ($existing_lab = $lab_check_result->fetch_assoc()) {
                    if ($existing_lab['day'] === $day) {
                        // Check for time overlap
                        if (
                            ($existing_lab['start_time'] <= $start_time && $existing_lab['end_time'] > $start_time) ||
                            ($existing_lab['start_time'] < $end_time && $existing_lab['end_time'] >= $end_time) ||
                            ($existing_lab['start_time'] >= $start_time && $existing_lab['end_time'] <= $end_time)
                        ) {
                            $error = "The lecture time slot overlaps with the lab time slot on $day.";
                        }
                    }
                }
            } elseif ($lecture_check_result->num_rows > 0 && $schedule_type === 'Lab') {
                // Check for time overlap if on the same day
                while ($existing_lecture = $lecture_check_result->fetch_assoc()) {
                    if ($existing_lecture['day'] === $day) {
                        // Check for time overlap
                        if (
                            ($existing_lecture['start_time'] <= $start_time && $existing_lecture['end_time'] > $start_time) ||
                            ($existing_lecture['start_time'] < $end_time && $existing_lecture['end_time'] >= $end_time) ||
                            ($existing_lecture['start_time'] >= $start_time && $existing_lecture['end_time'] <= $end_time)
                        ) {
                            $error = "The lab time slot overlaps with the lecture time slot on $day.";
                        }
                    }
                }
            }
        }
    }

    // Proceed with insertion if no errors
    if (!isset($error)) {
        $sql = "INSERT INTO section_schedules (dept_id, batch_id, section_id, course_id, instructor_id, room_id, day, start_time, end_time, academic_date_id, schedule_type) 
                VALUES ('$dept_id', '$batch_id', '$section_id', '$course_id', '$instructor_id', '$room_id', '$day', '$start_time', '$end_time', '$academic_date_id', '$schedule_type')";
        if ($conn->query($sql)) {
            $success = "Schedule added successfully!";
            if (isset($warning)) {
                $success .= " Warning: " . $warning;
            }
            // Refresh schedules
            $schedules_query = "SELECT ss.*, s.section_name, c.course_code, c.course_title, c.course_type, ss.schedule_type, i.instructor_id, i.instructor_name, r.id as room_id, r.room_name, b.building_name 
                                FROM section_schedules ss 
                                JOIN sections s ON ss.section_id = s.id 
                                JOIN courses c ON ss.course_id = c.course_id 
                                JOIN instructors i ON ss.instructor_id = i.instructor_id 
                                JOIN rooms r ON ss.room_id = r.id 
                                JOIN buildings b ON r.building_id = b.id 
                                WHERE ss.batch_id = '$selected_batch_id'";
            $schedules_result = $conn->query($schedules_query);
            $schedules = $schedules_result->fetch_all(MYSQLI_ASSOC);
        } else {
            $error = "Error adding schedule: " . $conn->error;
        }
    }
}

// Handle schedule deletion
if (isset($_POST['delete_schedule'])) {
    $schedule_id = $conn->real_escape_string($_POST['schedule_id']);
    $sql = "DELETE FROM section_schedules WHERE section_schedule_id = '$schedule_id'";
    $delete_result = $conn->query($sql);
    if ($delete_result) {
        $check_query = "SELECT * FROM section_schedules WHERE section_schedule_id = '$schedule_id'";
        $check_result = $conn->query($check_query);
        if ($check_result === false) {
            $error = "Error verifying deletion: " . $conn->error;
        } elseif ($check_result->num_rows == 0) {
            $success = "Schedule deleted successfully! (ID: $schedule_id)";
            $schedules_query = "SELECT ss.*, s.section_name, c.course_code, c.course_title, c.course_type, ss.schedule_type, i.instructor_id, i.instructor_name, r.id as room_id, r.room_name, b.building_name 
                                FROM section_schedules ss 
                                JOIN sections s ON ss.section_id = s.id 
                                JOIN courses c ON ss.course_id = c.course_id 
                                JOIN instructors i ON ss.instructor_id = i.instructor_id 
                                JOIN rooms r ON ss.room_id = r.id 
                                JOIN buildings b ON r.building_id = b.id 
                                WHERE ss.batch_id = '$selected_batch_id'";
            $schedules_result = $conn->query($schedules_query);
            if ($schedules_result === false) {
                $error = "Error refreshing schedules after deletion: " . $conn->error;
            } else {
                $schedules = $schedules_result->fetch_all(MYSQLI_ASSOC);
            }
        } else {
            $error = "Schedule deletion failed: Record still exists (ID: $schedule_id).";
        }
    } else {
        $error = "Error deleting schedule: " . $conn->error . " (ID: $schedule_id)";
    }
}
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Manage Schedules</title>
    <style>
        body {
            background: transparent;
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
        h2, h3 {
            color: #2c3e50;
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
        select, input {
            width: 100%;
            max-width: 300px;
            padding: 12px 15px;
            border: 1px solid #dcdcdc;
            border-radius: 5px;
            font-size: 14px;
            background: #f9f9f9;
            transition: all 0.3s ease;
        }
        select:focus, input:focus {
            border-color: #3498db;
            background: #fff;
            box-shadow: 0 0 5px rgba(52, 152, 219, 0.3);
        }
        select:focus + label,
        select:not(:placeholder-shown) + label,
        input:focus + label,
        input:not(:placeholder-shown) + label {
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
        .edit-btn {
            background: linear-gradient(45deg, #2196F3, #1976D2);
            margin-right: 5px;
        }
        .edit-btn:hover {
            box-shadow: 0 5px 15px rgba(33, 150, 243, 0.4);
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
        #rooms-details, #instructors-details {
            margin-top: 10px;
            padding: 10px;
            border: 1px solid #ddd;
            border-radius: 4px;
            background-color: #f9f9f9;
            text-align: left;
        }
        #rooms-details p, #instructors-details p {
            margin: 5px 0;
            color: #2c3e50;
            font-weight: 500;
        }
        #rooms-details li, #instructors-details li {
            color: #2c3e50;
            font-weight: 500;
        }
        .room-info, .instructor-info {
            margin-bottom: 15px;
            padding: 10px;
            border-bottom: 1px solid #eee;
        }
        .warning {
            color: #f39c12;
            font-weight: 500;
        }
        .occupied {
            color: #e74c3c;
            font-weight: 500;
        }
        .free {
            color: #2ecc71;
            font-weight: 500;
        }
    </style>
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600&display=swap" rel="stylesheet">
    <script>
        function updateScheduleType() {
            const courseSelect = document.getElementById('course_id');
            const scheduleTypeDiv = document.getElementById('schedule_type_div');
            const scheduleTypeSelect = document.getElementById('schedule_type');
            const selectedCourseId = courseSelect.value;

            const courseTypes = <?php echo json_encode(array_column($courses, 'course_type', 'course_id')); ?>;
            const courseType = courseTypes[selectedCourseId];

            if (courseType === 'Both') {
                scheduleTypeDiv.style.display = 'block';
                scheduleTypeSelect.value = '';
            } else {
                scheduleTypeDiv.style.display = 'none';
                scheduleTypeSelect.value = courseType === 'Lab' ? 'Lab' : 'Lecture';
            }
        }

        function updateRoomsDetails() {
            const daySelect = document.getElementById('day');
            const startTimeInput = document.getElementById('start_time');
            const endTimeInput = document.getElementById('end_time');
            const batchId = '<?php echo $selected_batch_id; ?>';
            const scheduleId = '<?php echo isset($edit_schedule) ? $edit_schedule['section_schedule_id'] : ''; ?>';
            const roomsDetailsDiv = document.getElementById('rooms-details');

            if (!daySelect.value || !startTimeInput.value || !endTimeInput.value || !batchId) {
                roomsDetailsDiv.innerHTML = '<p>Please select a day, start time, and end time to view room details.</p>';
                return;
            }

            const url = `get_all_rooms_details.php?day=${daySelect.value}&start_time=${startTimeInput.value}&end_time=${endTimeInput.value}&batch_id=${batchId}${scheduleId ? '&schedule_id=' + scheduleId : ''}`;
            fetch(url)
                .then(response => response.json())
                .then(data => {
                    if (data.error) {
                        roomsDetailsDiv.innerHTML = `<p class="error">${data.error}</p>`;
                        return;
                    }

                    let html = '';
                    data.rooms.forEach(room => {
                        html += `<div class="room-info">`;
                        html += `<p><strong>Room:</strong> ${room.room_name} (${room.building_name})</p>`;
                        html += `<p><strong>Room Type:</strong> ${room.type}</p>`;
                        html += `<p><strong>Availability:</strong> <span class="${room.is_available ? 'free' : 'occupied'}">${room.availability_status}</span></p>`;

                        if (!room.is_available) {
                            html += `<p><strong>Conflicting Sessions:</strong></p><ul>`;
                            room.conflicting_sessions.forEach(session => {
                                html += `<li>${session.course_title} (${session.schedule_type}) - ${session.section_name}: ${session.start_time} to ${session.end_time}</li>`;
                            });
                            html += `</ul>`;
                        }

                        html += `<p><strong>All Scheduled Sessions on ${daySelect.value}:</strong></p>`;
                        if (room.all_sessions.length > 0) {
                            html += `<ul>`;
                            room.all_sessions.forEach(session => {
                                html += `<li>${session.course_title} (${session.schedule_type}) - ${session.section_name}: ${session.start_time} to ${session.end_time}</li>`;
                            });
                            html += `</ul>`;
                        } else {
                            html += `<p>No other sessions scheduled in this room on ${daySelect.value}.</p>`;
                        }
                        html += `</div>`;
                    });

                    roomsDetailsDiv.innerHTML = html;
                })
                .catch(error => {
                    roomsDetailsDiv.innerHTML = `<p class="error">Error fetching rooms details: ${error.message}</p>`;
                });
        }

        function updateInstructorsDetails(instructorId = null) {
            const daySelect = document.getElementById('day');
            const startTimeInput = document.getElementById('start_time');
            const endTimeInput = document.getElementById('end_time');
            const batchId = '<?php echo $selected_batch_id; ?>';
            const scheduleId = '<?php echo isset($edit_schedule) ? $edit_schedule['section_schedule_id'] : ''; ?>';
            const instructorSelect = document.getElementById('instructor_id');
            const instructorsDetailsDiv = document.getElementById('instructors-details');
            const selectedInstructorId = instructorId || instructorSelect.value;

            if (!selectedInstructorId || !batchId) {
                instructorsDetailsDiv.innerHTML = '<p>Please select an instructor to view details.</p>';
                return;
            }

            let url = `get_instructor_details.php?instructor_id=${selectedInstructorId}&batch_id=${batchId}${scheduleId ? '&schedule_id=' + scheduleId : ''}`;
            if (daySelect.value && startTimeInput.value && endTimeInput.value) {
                url += `&day=${daySelect.value}&start_time=${startTimeInput.value}&end_time=${endTimeInput.value}`;
            }

            fetch(url)
                .then(response => {
                    if (!response.ok) {
                        throw new Error(`HTTP error! Status: ${response.status}`);
                    }
                    return response.json();
                })
                .then(data => {
                    if (data.error) {
                        instructorsDetailsDiv.innerHTML = `<p class="error">${data.error}</p>`;
                        return;
                    }

                    let html = '';
                    data.instructors.forEach(instructor => {
                        html += `<div class="instructor-info">`;
                        html += `<p><strong>Instructor:</strong> ${instructor.name}</p>`;
                        html += `<p><strong>Department:</strong> ${instructor.department}</p>`;
                        if (daySelect.value && startTimeInput.value && endTimeInput.value) {
                            html += `<p><strong>Availability on ${daySelect.value} at ${startTimeInput.value} - ${endTimeInput.value}:</strong> <span class="${instructor.is_available ? 'free' : 'occupied'}">${instructor.availability_status}</span></p>`;
                            if (!instructor.is_available) {
                                html += `<p><strong>Conflicting Sessions:</strong></p><ul>`;
                                instructor.conflicting_sessions.forEach(session => {
                                    html += `<li>${session.day}: ${session.start_time} to ${session.end_time} (${session.schedule_type})</li>`;
                                });
                                html += `</ul>`;
                            }
                        }
                        html += `<p><strong>Weekly Availability:</strong></p><ul>`;
                        for (const [day, times] of Object.entries(instructor.availability)) {
                            if (times === 'Free all day') {
                                html += `<li>${day}: Free all day</li>`;
                            } else {
                                html += `<li>${day}: Busy from ${times.join(', ')}</li>`;
                            }
                        }
                        html += `</ul>`;
                        html += `<p><strong>Courses Already Assigned:</strong></p>`;
                        if (instructor.assigned_courses.length > 0) {
                            html += `<ul>`;
                            instructor.assigned_courses.forEach(course => {
                                html += `<li>${course}</li>`;
                            });
                            html += `</ul>`;
                        } else {
                            html += `<p>No courses assigned in this batch.</p>`;
                        }
                        html += `</div>`;
                    });

                    instructorsDetailsDiv.innerHTML = html;
                })
                .catch(error => {
                    instructorsDetailsDiv.innerHTML = `<p class="error">Error fetching instructors details: ${error.message}</p>`;
                    console.error('Fetch error:', error);
                });
        }
    </script>
</head>
<body>
    <div class="container">
        <h2>Manage Schedules</h2>
        <a href="dept_head_dashboard.php"><button>Back to Dashboard</button></a>
        <a href="logout.php"><button>Logout</button></a>

        <?php if (isset($error)) echo "<p class='error'>$error</p>"; ?>
        <?php if (isset($success)) echo "<p class='success'>$success</p>"; ?>

        <!-- Batch Selection -->
        <form method="get">
            <div class="form-group">
                <select name="batch_id" id="batch_id" onchange="this.form.submit()" required>
                    <option value="">-- Select Batch --</option>
                    <?php foreach ($batches as $batch): ?>
                        <option value="<?php echo $batch['id']; ?>" <?php echo $selected_batch_id == $batch['id'] ? 'selected' : ''; ?>>
                            <?php echo htmlspecialchars($batch['batch_name'] . ' (' . $batch['dept_name'] . ')'); ?>
                        </option>
                    <?php endforeach; ?>
                </select>
                <label for="batch_id">Select Batch</label>
            </div>
        </form>

        <?php if ($selected_batch_id): ?>
            <!-- Schedule Form -->
            <h3><?php echo isset($edit_schedule) ? 'Edit Schedule' : 'Add New Schedule'; ?></h3>
            <form method="post">
                <input type="hidden" name="batch_id" value="<?php echo $selected_batch_id; ?>">
                <input type="hidden" name="dept_id" value="<?php echo $batches[array_search($selected_batch_id, array_column($batches, 'id'))]['dept_id']; ?>">
                <?php if (isset($edit_schedule)): ?>
                    <input type="hidden" name="schedule_id" value="<?php echo $edit_schedule['section_schedule_id']; ?>">
                <?php endif; ?>

                <div class="form-group">
                    <select name="section_id" id="section_id" required>
                        <option value="">-- Select Section --</option>
                        <?php foreach ($sections as $section): ?>
                            <option value="<?php echo $section['id']; ?>" <?php echo (isset($edit_schedule) && $edit_schedule['section_id'] == $section['id']) ? 'selected' : ''; ?>>
                                <?php echo htmlspecialchars($section['section_name']); ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                    <label for="section_id">Section</label>
                </div>

                <div class="form-group">
                    <select name="course_id" id="course_id" onchange="updateScheduleType()" required>
                        <option value="">-- Select Course --</option>
                        <?php foreach ($courses as $course): ?>
                            <option value="<?php echo $course['course_id']; ?>" <?php echo (isset($edit_schedule) && $edit_schedule['course_id'] == $course['course_id']) ? 'selected' : ''; ?>>
                                <?php echo htmlspecialchars($course['course_title']); ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                    <label for="course_id">Course</label>
                </div>

                <div id="schedule_type_div" style="display: none;" class="form-group">
                    <select name="schedule_type" id="schedule_type" required>
                        <option value="">-- Select Schedule Type --</option>
                        <option value="Lecture" <?php echo (isset($edit_schedule) && $edit_schedule['schedule_type'] == 'Lecture') ? 'selected' : ''; ?>>Lecture</option>
                        <option value="Lab" <?php echo (isset($edit_schedule) && $edit_schedule['schedule_type'] == 'Lab') ? 'selected' : ''; ?>>Lab</option>
                    </select>
                    <label for="schedule_type">Schedule Type</label>
                </div>

                <div class="form-group">
                    <select name="instructor_id" id="instructor_id" onchange="updateInstructorsDetails(this.value)" required>
                        <option value="">-- Select Instructor --</option>
                        <?php foreach ($instructors as $instructor): ?>
                            <option value="<?php echo $instructor['instructor_id']; ?>" <?php echo (isset($edit_schedule) && $edit_schedule['instructor_id'] == $instructor['instructor_id']) ? 'selected' : ''; ?>>
                                <?php echo htmlspecialchars($instructor['instructor_name']); ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                    <label for="instructor_id">Instructor</label>
                </div>

                <div id="instructors-details">
                    <p>Please select an instructor to view details.</p>
                </div>

                <div class="form-group">
                    <select name="day" id="day" onchange="updateRoomsDetails(); updateInstructorsDetails()" required>
                        <option value="">-- Select Day --</option>
                        <?php
                        $days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
                        foreach ($days as $day): ?>
                            <option value="<?php echo $day; ?>" <?php echo (isset($edit_schedule) && $edit_schedule['day'] == $day) ? 'selected' : ''; ?>>
                                <?php echo $day; ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                    <label for="day">Day</label>
                </div>

                <div class="form-group">
                    <input type="time" name="start_time" id="start_time" value="<?php echo isset($edit_schedule) ? $edit_schedule['start_time'] : ''; ?>" onchange="updateRoomsDetails(); updateInstructorsDetails()" required>
                    <label for="start_time">Start Time</label>
                </div>

                <div class="form-group">
                    <input type="time" name="end_time" id="end_time" value="<?php echo isset($edit_schedule) ? $edit_schedule['end_time'] : ''; ?>" onchange="updateRoomsDetails(); updateInstructorsDetails()" required>
                    <label for="end_time">End Time</label>
                </div>

                <div id="rooms-details">
                    <p>Please select a day, start time, and end time to view room details.</p>
                </div>

                <div class="form-group">
                    <select name="room_id" id="room_id" required>
                        <option value="">-- Select Room --</option>
                        <?php foreach ($rooms as $room): ?>
                            <option value="<?php echo $room['id']; ?>" <?php echo (isset($edit_schedule) && $edit_schedule['room_id'] == $room['id']) ? 'selected' : ''; ?>>
                                <?php echo htmlspecialchars($room['room_name'] . ' (' . $room['building_name'] . ', ' . $room['type'] . ')'); ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                    <label for="room_id">Room</label>
                </div>

                <button type="submit" name="<?php echo isset($edit_schedule) ? 'update_schedule' : 'add_schedule'; ?>">
                    <?php echo isset($edit_schedule) ? 'Update Schedule' : 'Add Schedule'; ?>
                </button>
                <?php if (isset($edit_schedule)): ?>
                    <a href="manage_schedule.php?batch_id=<?php echo $selected_batch_id; ?>"><button type="button">Cancel Edit</button></a>
                <?php endif; ?>
            </form>

            <!-- Display Schedules -->
            <?php if (!empty($schedules)): ?>
                <div class="table-container">
                    <h3>Schedules for Selected Batch</h3>
                    <table>
                        <tr>
                            <th>Section</th>
                            <th>Course</th>
                            <th>Instructor</th>
                            <th>Room</th>
                            <th>Day</th>
                            <th>Time</th>
                            <th>Schedule Type</th>
                            <th>Actions</th>
                        </tr>
                        <?php foreach ($schedules as $schedule): 
                            $course_display = htmlspecialchars($schedule['course_title'] . ' (' . $schedule['schedule_type'] . ')');
                        ?>
                            <tr>
                                <td><?php echo htmlspecialchars($schedule['section_name']); ?></td>
                                <td><?php echo $course_display; ?></td>
                                <td><?php echo htmlspecialchars($schedule['instructor_name']); ?></td>
                                <td><?php echo htmlspecialchars($schedule['room_name'] . ' (' . $schedule['building_name'] . ')'); ?></td>
                                <td><?php echo htmlspecialchars($schedule['day']); ?></td>
                                <td><?php echo htmlspecialchars($schedule['start_time'] . ' - ' . $schedule['end_time']); ?></td>
                                <td><?php echo htmlspecialchars($schedule['schedule_type']); ?></td>
                                <td>
                                    <a href="manage_schedule.php?batch_id=<?php echo $selected_batch_id; ?>&edit_schedule_id=<?php echo $schedule['section_schedule_id']; ?>">
                                        <button class="edit-btn">Edit</button>
                                    </a>
                                    <form method="post" style="display:inline;">
                                        <input type="hidden" name="schedule_id" value="<?php echo $schedule['section_schedule_id']; ?>">
                                        <button type="submit" name="delete_schedule" class="delete-btn" onclick="return confirm('Are you sure you want to delete this schedule?');">Delete</button>
                                    </form>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </table>
                </div>
            <?php else: ?>
                <p>No schedules set for this batch yet.</p>
            <?php endif; ?>
        <?php endif; ?>
    </div>
</body>
</html>

<?php
$conn->close();
?>