# Interactive Geo-Dispatch System

## Overview

This is a full-stack web application designed for service representatives and field managers that provides advanced geographical capabilities, contractor coordination, data management, and modern UX. The system is built for Hebrew-speaking users with comprehensive location-based services and technician coordination features.

The application supports two user roles: Admin users who can manage data and upload files, and regular Users who can view data and coordinate technicians. The system integrates Excel file processing, interactive maps, distance calculations, and smart contractor matching algorithms.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes (August 28, 2025)

### Complete Edit & Delete Functionality
- ✓ Added complete edit and delete functionality for contractors in management view
- ✓ Added complete edit and delete functionality for fault types in management view
- ✓ Updated dialogs to show proper titles (Add vs Edit) based on context
- ✓ Fixed all onClick handlers for edit and delete buttons

### Enhanced Data Export System
- ✓ Replaced single export button with 3 separate export options
- ✓ Export contractors with full details (name, email, phone, region, priority, working hours, travel time)
- ✓ Export fault types with Hebrew names, duration, SLA days, and creation date
- ✓ Export settlements with all details (name, address, region, sub-region, coordinates, working hours, slots)
- ✓ Added UTF-8 BOM support for proper Hebrew display in Excel
- ✓ Proper Hebrew file names for all exports

### Google Maps Integration Fixes
- ✓ Fixed Google Maps to read settings from system configuration instead of hardcoded values
- ✓ Map center and zoom level now dynamically loaded from database settings
- ✓ Updated GoogleMap component to accept mapCenter and zoomLevel props
- ✓ Connected map-view to system settings for proper configuration

### Fault Types Excel Upload & Management
- ✓ Fixed Excel upload functionality - changed from apiRequest to direct fetch for better multipart form data handling
- ✓ Added intelligent column name detection for Hebrew and English Excel files
- ✓ Added user guidance for Excel file format requirements
- ✓ Enhanced error logging and debugging for Excel processing
- ✓ Successfully processed 5 fault types from uploaded Excel file

### UI/UX Improvements  
- ✓ Removed "תת-אזור" prefix from all sub-region displays
- ✓ Clean sub-region names now show only color indicator with name
- ✓ Updated table headers from "תת-אזור" to "אזור משני"
- ✓ Applied text cleaning across map view, Google map legend, and color legend components

### Database Cleanup
- ✓ Removed old hardcoded sub-regions (חיפה, באר שבע, רמת גן) from database
- Working hours default to 08:00-18:00, arrival days Sunday-Thursday as requested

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