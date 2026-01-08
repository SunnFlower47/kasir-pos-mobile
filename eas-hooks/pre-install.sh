#!/usr/bin/env bash

# Override npm ci to use npm install with legacy-peer-deps
# This is needed for react-native-ping peer dependency conflict

set -euo pipefail

echo "📦 Installing dependencies with legacy-peer-deps..."

# Remove package-lock.json if exists to allow fresh install
if [ -f "package-lock.json" ]; then
  echo "⚠️  Removing package-lock.json for fresh install..."
  rm package-lock.json
fi

# Install with legacy-peer-deps
npm install --legacy-peer-deps

echo "✅ Dependencies installed successfully"


# Override npm ci to use npm install with legacy-peer-deps
# This is needed for react-native-ping peer dependency conflict

set -euo pipefail

echo "📦 Installing dependencies with legacy-peer-deps..."

# Remove package-lock.json if exists to allow fresh install
if [ -f "package-lock.json" ]; then
  echo "⚠️  Removing package-lock.json for fresh install..."
  rm package-lock.json
fi

# Install with legacy-peer-deps
npm install --legacy-peer-deps

echo "✅ Dependencies installed successfully"

