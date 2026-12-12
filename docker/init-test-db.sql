-- Creates an isolated database for the automated integration test suite.
-- This runs only when the Postgres volume is initialised for the first time.
CREATE DATABASE leadscope_test OWNER leadscope;
