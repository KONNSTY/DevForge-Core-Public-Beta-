using System.Text;

namespace DevForge.Services;

internal static class SqlSandbox
{
    // The SQL is data, not source code. It only reaches a disposable SQLite database
    // inside the isolated Python runtime, never the application host.
    public static string CreateProgram(string sql) =>
        $$"""
        import base64, sqlite3, json
        source = base64.b64decode('{{Convert.ToBase64String(Encoding.UTF8.GetBytes(sql))}}').decode('utf-8')
        db = sqlite3.connect(':memory:')
        db.executescript(
        'CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER);'
        'INSERT INTO products VALUES (1, "Notebook", 12), (2, "Pen", 3), (3, "Backpack", 45);'
        'CREATE TABLE orders (id INTEGER PRIMARY KEY, product_id INTEGER, quantity INTEGER);'
        'INSERT INTO orders VALUES (1, 1, 2), (2, 2, 5), (3, 3, 1);')
        denied = {sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH, sqlite3.SQLITE_PRAGMA}
        def authorize(action, arg1, arg2, database, trigger):
            if action in denied or (action == sqlite3.SQLITE_FUNCTION and (arg2 or '').lower() in ('load_extension', 'writefile', 'readfile')):
                return sqlite3.SQLITE_DENY
            return sqlite3.SQLITE_OK
        db.set_authorizer(authorize)
        db.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, 1000000)
        steps = 0
        def budget():
            global steps
            steps += 1
            return int(steps > 1000)
        db.set_progress_handler(budget, 1000)
        statements = []
        start = 0
        for index, char in enumerate(source):
            if char == ';' and sqlite3.complete_statement(source[start:index+1]):
                statements.append(source[start:index+1])
                start = index+1
        if source[start:].strip():
            statements.append(source[start:])
        if len(statements) > 20:
            raise ValueError('Maximum 20 SQL statements per run.')
        for statement in statements:
            cursor = db.execute(statement)
            if cursor.description:
                print(json.dumps([column[0] for column in cursor.description]))
                for row in cursor.fetchmany(50):
                    print(json.dumps(row, default=str, ensure_ascii=False))
            else:
                print('Statement completed.')
        db.close()
        """;
}
