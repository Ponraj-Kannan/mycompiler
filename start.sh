#!/bin/bash
# ⚡ Online Compiler - Start Script
# Starts both the backend server and frontend dev server

echo ""
echo "⚡  Starting Online Compiler..."
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌  Node.js not found. Please install Node.js first."
    exit 1
fi

# Start backend server in background
echo "🔧  Starting backend server on port 4000..."
cd "$(dirname "$0")/server" && node index.js &
BACKEND_PID=$!
cd "$(dirname "$0")"

# Wait a moment for backend to start
sleep 1

# Start frontend
echo "🎨  Starting frontend on port 5173..."
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Frontend: http://localhost:5173"
echo "  Backend:  http://localhost:4000"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Kill backend when frontend exits
trap "kill $BACKEND_PID 2>/dev/null" EXIT

npm run dev
