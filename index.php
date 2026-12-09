<?php
// Enable error reporting for debugging
ini_set('display_errors', 1);
error_reporting(E_ALL);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Home - Class Scheduling</title>
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
    <style>
        body {
            font-family: 'Poppins', sans-serif;
            margin: 0;
            padding: 0;
            background: url('image/Featured.jpg') no-repeat center center fixed;
            background-size: cover;
            min-height: 100vh;
        }

        .header {
            background: linear-gradient(to right, #4e54c8, #8f94fb);
            padding: 20px 0;
            text-align: center;
            box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
        }

        .logo {
            width: 150px;
            transition: transform 0.6s ease;
        }

        .logo:hover {
            transform: rotate(360deg);
        }

        .nav ul {
            list-style: none;
            padding: 0;
            margin: 15px 0 0;
            display: flex;
            justify-content: center;
            gap: 15px;
            flex-wrap: wrap;
        }

        .nav-link {
            color: #ffffff;
            text-decoration: none;
            padding: 10px 18px;
            border-radius: 8px;
            font-weight: 500;
            background-color: rgba(255, 255, 255, 0.1);
            transition: all 0.3s ease;
        }

        .nav-link:hover {
            background-color: rgba(255, 255, 255, 0.3);
        }

        .nav-link i {
            margin-right: 6px;
        }

        .main {
            background-color: rgba(255, 255, 255, 0.92);
            margin: 40px auto;
            padding: 40px;
            max-width: 900px;
            border-radius: 15px;
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.15);
            animation: fadeIn 1s ease;
        }

        .heading {
            font-size: 2.8em;
            color: #2c3e50;
            margin-bottom: 10px;
        }

        .tagline {
            font-size: 1.4em;
            color: #7f8c8d;
            margin-bottom: 30px;
        }

        .cta-button {
            background-color: #e74c3c;
            color: white;
            padding: 15px 35px;
            border-radius: 30px;
            font-weight: 600;
            text-decoration: none;
            display: inline-block;
            transition: background-color 0.3s, transform 0.3s, box-shadow 0.3s;
        }

        .cta-button:hover {
            background-color: #c0392b;
            transform: scale(1.05);
            box-shadow: 0 0 15px rgba(231, 76, 60, 0.7);
        }

        .section-heading {
            font-size: 1.8em;
            color: #34495e;
            margin-bottom: 15px;
            border-left: 5px solid #3498db;
            padding-left: 10px;
        }

        .section-text {
            font-size: 1.1em;
            color: #2c3e50;
            line-height: 1.6;
        }

        .about-us,
        .key-features {
            background: #ffffff;
            border-left: 4px solid #3498db;
            border-radius: 10px;
            padding: 25px;
            margin-bottom: 30px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
        }

        .key-features ul {
            list-style: disc;
            padding-left: 20px;
            color: #2c3e50;
        }

        .key-features li {
            margin-bottom: 10px;
            font-size: 1.05em;
        }

        .contact-info {
            font-size: 1em;
            color: #34495e;
            margin: 10px 0;
        }

        .contact-info i {
            color: #e74c3c;
            margin-right: 8px;
        }

        .footer {
            background-color: #2c3e50;
            color: #ecf0f1;
            padding: 20px;
            text-align: center;
        }

        .social-links a {
            color: white;
            margin: 0 12px;
            font-size: 1.4em;
            transition: color 0.3s;
        }

        .social-links a:hover {
            color: #e74c3c;
        }

        @keyframes fadeIn {
            from {
                opacity: 0;
                transform: translateY(30px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        @media (max-width: 768px) {
            .main {
                padding: 25px;
                margin: 20px;
            }

            .heading {
                font-size: 2em;
            }

            .tagline {
                font-size: 1.1em;
            }

            .cta-button {
                padding: 12px 25px;
            }

            .section-heading {
                font-size: 1.4em;
            }
        }
    </style>
</head>
<body>
    <header class="header">
        <img class="logo" src="image/DMUlog.png" alt="Markos University Logo">
        <nav class="nav">
            <ul>
                <li><a class="nav-link" href="index.php"><i class="fas fa-home"></i> Home</a></li>
                <li><a class="nav-link" href="public_schedule.php"><i class="fas fa-calendar-alt"></i> View Schedule</a></li>
                <li><a class="nav-link" href="login.php"><i class="fas fa-sign-in-alt"></i> Login</a></li>
                <li><a class="nav-link" href="signup.php"><i class="fas fa-user-plus"></i> Sign Up</a></li>
                <li><a class="nav-link" href="feedback.php"><i class="fas fa-comment"></i> Give Feedback</a></li>
            </ul>
        </nav>
    </header>

    <main class="main">
        <h1 class="heading">Welcome to Class Scheduling System</h1>
        <p class="tagline">Manage your class schedules efficiently.</p>
        <p><a href="public_schedule.php" class="cta-button">View Class Schedules</a></p>

        <div class="about-us">
            <h2 class="section-heading">About Us</h2>
            <p class="section-text">
                The Class Scheduling System at Markos University is designed to streamline the process of managing academic schedules for students, faculty, and administrators. Our mission is to provide an intuitive platform that ensures efficient scheduling, reduces conflicts, and enhances the overall educational experience. We are committed to supporting the university community with innovative tools and reliable services.
            </p>
        </div>

        <div class="key-features">
            <h2 class="section-heading">Key Features</h2>
            <ul>
                <li>Real-time schedule updates for students and faculty.</li>
                <li>Automatic conflict detection and resolution.</li>
                <li>User-friendly interface for easy navigation.</li>
                <li>Personalized schedule management for all users.</li>
                <li>Administrative tools for efficient schedule planning.</li>
            </ul>
        </div>

        <h2 class="section-heading">Contact Us</h2>
        <p class="contact-info"><i class="fas fa-envelope"></i> Email: dessieaweke@gmail.com</p>
        <p class="contact-info"><i class="fas fa-envelope"></i> Email: yhalemayalu@gmail.com</p>
        <p class="contact-info"><i class="fas fa-map-marker-alt"></i> Address: Debre Markos University, Burie Campus, Burie Town, Ethiopia</p>
    </main>

    <footer class="footer">
        <p>© 2025 Markos University. All rights reserved. This site and its content are protected under international copyright laws.</p>
        <div class="social-links">
            <a href="#"><i class="fab fa-facebook"></i></a>
            <a href="#"><i class="fab fa-twitter"></i></a>
            <a href="#"><i class="fab fa-instagram"></i></a>
        </div>
    </footer>
</body>
</html>
