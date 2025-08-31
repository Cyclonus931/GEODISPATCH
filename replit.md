# Interactive Geo-Dispatch System

## Overview

This is a full-stack web application designed for service representatives and field managers that provides advanced geographical capabilities, contractor coordination, data management, and modern UX. The system is built for Hebrew-speaking users with comprehensive location-based services and technician coordination features.

The application supports two user roles: Admin users who can manage data and upload files, and regular Users who can view data and coordinate technicians. The system integrates Excel file processing, interactive maps, distance calculations, and smart contractor matching algorithms.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes (August 31, 2025)

### Advanced Contractor Coordination Algorithm & User Management
- ✓ **Smart SLA-Based Recommendations**: New algorithm considers SLA deadlines and workload optimization
- ✓ **Workload Distribution Logic**: Prefers days when contractors have existing work in same region
- ✓ **Manager Approval Workflow**: Automatic detection of exceptions requiring management approval
- ✓ **Date Flexibility**: System suggests optimal dates when user doesn't specify preferred date
- ✓ **User Management Interface**: Complete CRUD system for managing system users with role-based access
- ✓ **Role-Based Access Control**: Admin users see full system, regular users see only map and basic features
- ✓ **Advanced Match Scoring**: Multi-factor algorithm considering region match, utilization, SLA compliance

### Previous Changes (August 28, 2025)
- ✓ **Intelligent Day Detection**: Fixed Excel parsing to accurately read working days per contractor
- ✓ **Removed Priority Matrix**: All contractor priorities now managed within contractor editing interface
- ✓ **Working Days Column**: Added database field to store specific working days (e.g., "ב,ה" for Monday/Thursday only)
- ✓ **Enhanced Excel Processing**: System now reads specific day columns (א,ב,ג,ד,ה) to determine actual working days
- ✓ **Contractor Persistence**: Excel uploads no longer delete existing contractors, preventing data loss

## Recent Changes (August 28, 2025)

### Advanced Contractor Management System
- ✓ **Dual Contractor Types**: Regular contractors (08:00-18:00) vs. Nextcom contractors (limited slots)
- ✓ **Dynamic Form**: Contractor form adapts to show relevant fields based on type selection
- ✓ **Settlement Assignment**: Nextcom contractors can be assigned to specific settlements
- ✓ **Slot Configuration**: Configurable slot duration (2-4 hours) and weekly frequency
- ✓ **Excel Upload**: Complete Excel import system for contractors with template
- ✓ **Database Schema**: Extended contractors table with new fields for contractor types

### Enhanced Data Management
- ✓ Complete edit and delete functionality for contractors and fault types
- ✓ Enhanced data export system with 3 separate export options
- ✓ Export contractors with full details including contractor type and slot information
- ✓ UTF-8 BOM support for proper Hebrew display in Excel
- ✓ Intelligent column mapping for Hebrew and English Excel files

### Smart Contractor Coordination Framework
- ✓ **Regular Contractors**: Full-day availability with travel time optimization
- ✓ **Nextcom Contractors**: Specialized for specific settlements with limited time slots
- ✓ **Assignment Logic**: Foundation for intelligent contractor recommendations
- ✓ **Settlement Matching**: Nextcom contractors linked to specific geographic areas

### Google Maps Integration & UI Improvements
- ✓ Fixed Google Maps to read settings from system configuration
- ✓ Map center and zoom level dynamically loaded from database
- ✓ Clean sub-region displays without "תת-אזור" prefix
- ✓ Updated table headers and improved visual consistency

### Excel Processing & File Management
- ✓ Contractors Excel upload with comprehensive template and documentation
- ✓ Fault types Excel upload with intelligent column detection
- ✓ Robust error handling and user guidance for file formats
- ✓ Example files: `example-contractors-format.md`, `דוגמה-קבלנים.xlsx`

## System Architecture

### Frontend Architecture
- **React with TypeScript**: Modern component-based architecture using functional components and hooks
- **Vite**: Fast build tool and development server with hot module replacement
- **Tailwind CSS**: Utility-first CSS framework for responsive design
- **Shadcn/ui**: Modern component library built on Radix UI primitives
- **React Query (TanStack Query)**: Server state management with caching and synchronization
- **Wouter**: Lightweight client-side routing
- **Right-to-left (RTL) Support**: Full Hebrew language interface support

### Backend Architecture
- **Express.js**: RESTful API server with TypeScript
- **Session-based Authentication**: Secure session management with PostgreSQL storage
- **Replit Authentication**: Integration with Replit's OIDC authentication system
- **File Processing**: Excel file parsing and data import capabilities
- **Middleware Pattern**: Request logging, error handling, and authentication middleware

### Database Design
- **PostgreSQL with Neon**: Cloud-hosted database with connection pooling
- **Drizzle ORM**: Type-safe database operations with schema validation
- **Hierarchical Data Structure**: Regions → Sub-regions → Settlements with proper relationships
- **User Management**: Role-based access control (admin/user)
- **Audit Logging**: Activity tracking for system changes

### Key Data Models
- **Users**: Authentication and role management
- **Geographical Hierarchy**: Regions, sub-regions, and settlements with coordinates
- **Contractors**: Service providers with specialties, priorities, and availability
- **Fault Types**: Service categories with duration and SLA requirements
- **Appointments**: Scheduled service appointments with contractor assignments

### Smart Coordination Algorithm
- **Multi-factor Matching**: Considers specialty match, availability, travel time, SLA compliance, and capacity optimization
- **Priority Scoring**: Weighted algorithm for contractor selection based on priority levels
- **Geographic Optimization**: Distance and travel time calculations for efficient routing
- **Capacity Management**: Slot-based availability tracking and optimization

### File Processing System
- **Excel Import/Export**: Support for Hebrew Excel files with settlement data
- **Data Validation**: Schema validation for imported data
- **Coordinate Geocoding**: Integration with mapping services for address conversion
- **Bulk Operations**: Efficient processing of large datasets

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL database driver for Neon cloud database
- **drizzle-orm**: Type-safe ORM for database operations
- **express**: Web application framework for Node.js
- **@tanstack/react-query**: Server state management and caching
- **react & react-dom**: Core React framework

### UI and Styling
- **@radix-ui/***: Comprehensive set of accessible UI primitives
- **tailwindcss**: Utility-first CSS framework
- **class-variance-authority**: Utility for managing component variants
- **lucide-react**: Icon library for modern interfaces

### Authentication and Security
- **openid-client**: OpenID Connect client for authentication
- **passport**: Authentication middleware
- **express-session**: Session management middleware
- **connect-pg-simple**: PostgreSQL session store

### File Processing and Data Management
- **xlsx**: Excel file reading and writing capabilities
- **zod**: Runtime type validation and schema validation
- **date-fns**: Date manipulation and formatting utilities

### Development and Build Tools
- **vite**: Modern build tool and development server
- **typescript**: Type-safe JavaScript development
- **@replit/vite-plugin-runtime-error-modal**: Development error handling
- **esbuild**: Fast JavaScript bundler for production builds

### External APIs (Future Integration)
- **Google Maps API**: Geocoding, distance calculations, and mapping services
- **Nominatim**: Alternative geocoding service for address resolution