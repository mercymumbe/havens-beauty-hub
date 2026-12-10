# Havens Beauty Hub – Stock and Inventory Management System
A web-based stock and inventory management system designed to help Havens Beauty Hub manage products, monitor stock levels, record sales, track purchases, manage expenses, and generate business reports.
The system provides separate workspaces for Administrators, Managers, and Staff members, with role-based access control to protect business information and operations.

livelink:https://havens-beauty-hub.vercel.app/

## . Project Overview
Havens Beauty Hub Stock and Inventory Management System is built to simplify daily business operations by providing a centralized platform for managing inventory and tracking business activities.
The system helps the business:
-  Manage products and product categories.
-  Monitor available stock quantities.
-  Identify products that need restocking.
-  Record daily sales and transactions.
-  Manage purchases and suppliers.
-  Track stock movements.
-  Record and manage business expenses.
-  Monitor business performance through reports.
-  Control access according to user roles

## Features
### Dashboard
Provides an overview of business activities and important operational information.
Depending on the user's role, the dashboard can display:
- Sales summaries.
- Product stock information.
- Low-stock alerts.
- Recent transactions.
- Business activity summaries.
- Quick access to frequently used pages.

### Supplier Management
- Register and manage suppliers.
- Maintain supplier information.
- Access supplier records.

### Purchase Management
- Record stock purchases.
- Manage purchase information.
- Monitor purchase status.
- Track received stock.

### Product Management
- Add and manage products.
- View available inventory.
- Monitor product quantities.
- Set product reorder levels.
- Identify low-stock products.
- Update permitted product information.

### Sales Management
- Record customer sales.
- Select products and quantities.
- Calculate transaction totals.
- Record payment methods.
- Maintain sales records.
- Track sales transactions.

## Stock Movement Management
- Track stock movements.
- Record permitted stock deductions.
- Monitor stock changes resulting from business transactions.

### Expense Management
- Record business expenses.
- View expense records.
- Allow authorized users to edit and delete expenses.

### Reports and Business Analysis
Provides business information to support operational decisions, including sales reporting and profitability analysis where implemented.

### User Profile Management
- View personal account information.
- Update permitted profile details.
- Access role-specific account information.

## User Roles and Permissions
The system uses role-based access control with three main user roles.
1. Administrator
The Administrator has the highest level of access.
Responsibilities include:
- Accessing administrative dashboards.
- Managing business users and system access.
- Managing business settings.
- Overseeing business operations.
- Accessing authorized business records.
Administrator accounts are securely provisioned and cannot be created through public registration.

2. Manager
The Manager oversees daily business operations.
Manager permissions include:
- Accessing the Manager Dashboard.
- Managing products.
- Managing suppliers.
- Managing purchases.
- Recording and viewing sales.
- Managing stock movements.
- Managing expenses.
- Accessing reports.
- Viewing and updating their profile.

3. Staff
Staff members handle permitted day-to-day operations.
Staff permissions include:
- Accessing the Staff Dashboard.
- Viewing products.
- Recording permitted stock deductions through sales.
- Recording and viewing their own sales.
- Viewing and updating permitted personal profile information.
Staff members have restricted access to sensitive business operations and management records.

Note: Access is enforced through application routes and Firebase Firestore security rules. 

## Technologies Used

React.js-Frontend application
JavaScript-Application functionality
Tailwind CSS-Responsive user interface styling
Firebase Authentication-User authentication
Firebase Firestore-Cloud database
React Router-Application navigation
Lucide React-Icons and interface elements
Vite-Development server and build tool

## Design
The system provides separate dashboards and navigation layouts for the three user roles.
The interface is designed to support:
- Desktop computers.
- Tablets.
- Mobile phones.
- Responsive navigation.
- Role-specific dashboards.
- Consistent purple and gold branding

## Installation and Setup
Prerequisites
Install the following:
- Node.js
- npm
- Visual Studio Code 
- A Firebase project
Step 1: Clone the Repository
https://github.com/mercymumbe/havens-beauty-hub.git
Step 2: Go into the project folder
search Havens-beauty-hub
Step 3: Install Dependencies
npm install
Step 4: Configure Firebase
Create or select a Firebase project in the Firebase Console.
Enable:
1.	Firebase Authentication.
2.	Cloud Firestore.
Configure the Firebase application credentials in:
src/firebase.js
Ensure the application uses the correct Firebase project configuration and business identifier.
The business identifier used by the system is:
havens-beauty-hub
Step 5: Configure Firestore Security Rules
Deploy the project's Firestore security rules to Firebase.
The rules should enforce:
- Authentication requirements.
- Business ownership restrictions.
- Role-based access.
- Product access permissions.
- Sales ownership restrictions.
- Stock movement restrictions.
- Expense management permissions.
- Protection of administrative settings.
Step 6: Start the Development Server
npm run dev
Vite will display a local development URL, usually:
http://localhost:5173
Open the displayed URL in your browser.

## Authentication and Access Control
The system uses Firebase Authentication for login and account authentication.
User roles are maintained in Firestore user profiles.
The supported role identifiers are:
admin
manager
staff
The application checks the authenticated user's profile and role before granting access to protected dashboard routes.
Users must also have an active account associated with the correct business.
Administrator accounts are provisioned securely. Manager and Staff registration follows the registration policy configured for the application and must remain consistent with the Firestore security rules.

## Project Structure
![image of project structure](public/projectStructure.png)


## Deploy to versel

## Screenhorts
![Landing page screenshot](public/landingpage.png)
![admindashboard sreenshot](public/admindashboard.png)
![managersdashboard screenshot](public/managerdashboard.png)
![Staffdashboard screenshot](public/staffdashboard.png)

## Author
Mercy Mutua, Zindua School, Frontent Capstone. 




