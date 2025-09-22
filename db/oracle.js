import oracledb from 'oracledb';
import dotenv from 'dotenv';

dotenv.config();

// Oracle connection configuration
const dbConfig = {
  user: process.env.ORACLE_USER,
  password: process.env.ORACLE_PASSWORD,
  connectString: process.env.ORACLE_CONNECT_STRING,
  poolMin: 2,
  poolMax: 10,
  poolIncrement: 1,
  poolTimeout: 60,
  poolPingInterval: 60,
  stmtCacheSize: 30
};

let pool;

// Initialize Oracle connection pool
export async function initializeOracle() {
  try {
    // Use existing Oracle 21c installation
    oracledb.initOracleClient({ libDir: 'C:\\oracle21c\\WINDOWS.X64_213000_db_home\\bin' });
    
    pool = await oracledb.createPool(dbConfig);
    console.log('Connected to Oracle Database');
    return pool;
  } catch (error) {
    console.error('Oracle connection error:', error.message);
    throw error;
  }
}

// Get connection from pool
export async function getConnection() {
  if (!pool) {
    await initializeOracle();
  }
  return await pool.getConnection();
}

// Execute query with parameters
export async function executeQuery(sql, binds = [], options = {}) {
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(sql, binds, {
      autoCommit: true,
      outFormat: oracledb.OUT_FORMAT_OBJECT,
      ...options
    });
    return result;
  } catch (error) {
    console.error('Oracle query error:', error.message);
    throw error;
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (error) {
        console.error('Error closing connection:', error.message);
      }
    }
  }
}

// Execute multiple statements in transaction
export async function executeTransaction(statements) {
  let connection;
  try {
    connection = await getConnection();
    await connection.execute('BEGIN', [], { autoCommit: false });
    
    const results = [];
    for (const { sql, binds } of statements) {
      const result = await connection.execute(sql, binds);
      results.push(result);
    }
    
    await connection.commit();
    return results;
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Rollback error:', rollbackError.message);
      }
    }
    console.error('Transaction error:', error.message);
    throw error;
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (error) {
        console.error('Error closing connection:', error.message);
      }
    }
  }
}

// Close pool
export async function closePool() {
  if (pool) {
    await pool.close();
    console.log('Oracle pool closed');
  }
}

export default {
  initializeOracle,
  getConnection,
  executeQuery,
  executeTransaction,
  closePool
};
