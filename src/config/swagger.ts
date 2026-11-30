import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Expense Management & Approval Platform API',
      version: '1.0.0',
      description:
        'REST API for managing employee expense requests, approvals, and workflow transitions.',
    },
    servers: [{ url: '/api', description: 'API base path' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        UserObject: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            name: { type: 'string', example: 'John Doe' },
            email: { type: 'string', format: 'email', example: 'john@example.com' },
            role: { type: 'string', enum: ['USER', 'ADMIN'] },
            status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        ExpenseObject: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            title: { type: 'string', example: 'Client Meeting Travel' },
            employeeId: { type: 'integer', example: 1 },
            department: { type: 'string', example: 'Sales' },
            category: { type: 'string', example: 'Travel' },
            amount: { type: 'number', format: 'float', example: 12500.0 },
            expenseDate: { type: 'string', format: 'date', example: '2026-11-10' },
            description: { type: 'string', nullable: true },
            priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'] },
            status: {
              type: 'string',
              enum: [
                'DRAFT',
                'SUBMITTED',
                'PROCESSING',
                'APPROVAL_REQUIRED',
                'APPROVED',
                'REJECTED',
                'COMPLETED',
                'FAILED',
              ],
            },
            createdBy: { type: 'integer', example: 1 },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
            employee: {
              type: 'object',
              properties: {
                id: { type: 'integer' },
                name: { type: 'string' },
                email: { type: 'string' },
              },
            },
          },
        },
        HistoryEntryObject: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            expenseId: { type: 'integer' },
            fromStatus: { type: 'string', nullable: true },
            toStatus: { type: 'string' },
            action: { type: 'string', example: 'SUBMITTED' },
            comments: { type: 'string', nullable: true },
            performedBy: { type: 'integer' },
            createdAt: { type: 'string', format: 'date-time' },
            performer: {
              type: 'object',
              properties: {
                id: { type: 'integer' },
                name: { type: 'string' },
                email: { type: 'string' },
                role: { type: 'string' },
              },
            },
          },
        },
        PaginationMeta: {
          type: 'object',
          properties: {
            page: { type: 'integer', example: 1 },
            pageSize: { type: 'integer', example: 10 },
            totalCount: { type: 'integer', example: 42 },
            totalPages: { type: 'integer', example: 5 },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'UNAUTHORIZED' },
                message: { type: 'string', example: 'Invalid or expired token' },
                details: { type: 'array', items: { type: 'object' }, nullable: true },
              },
            },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'Auth', description: 'Authentication endpoints' },
      { name: 'Users', description: 'User management (ADMIN only)' },
      { name: 'Expenses', description: 'Expense CRUD operations' },
      { name: 'Workflow', description: 'Expense workflow transitions' },
      { name: 'History', description: 'Expense audit history' },
      { name: 'Dashboard', description: 'Statistics and dashboard data' },
      { name: 'Events', description: 'Real-time SSE updates' },
      { name: 'Health', description: 'Service health check' },
    ],
  },
  apis: ['./src/routes/*.ts', './src/routes/index.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);
