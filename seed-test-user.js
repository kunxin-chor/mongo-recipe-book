require('dotenv').config();

const bcrypt = require('bcrypt');
const { connect, disconnect } = require('./db');

const TEST_USER_EMAIL = 'testuser@email.com';
const TEST_USER_PASSWORD = process.env.TEST_USER_PASSWORD || 'testpassword';

async function seedTestUser() {
    try {
        const db = await connect(process.env.MONGO_URI, process.env.DB_NAME);
        const users = db.collection('users');

        const existingUser = await users.findOne({ email: TEST_USER_EMAIL });

        if (existingUser) {
            console.log(`${TEST_USER_EMAIL} already exists.`);
            return;
        }

        const password = await bcrypt.hash(TEST_USER_PASSWORD, 12);
        await users.insertOne({
            email: TEST_USER_EMAIL,
            password
        });

        console.log(`${TEST_USER_EMAIL} was created.`);
    } catch (error) {
        console.error('Unable to seed the test user:', error);
        process.exitCode = 1;
    } finally {
        await disconnect();
    }
}

seedTestUser();
