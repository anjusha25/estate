import pymysql

# Configure PyMySQL as the MySQLdb driver for Django's MySQL backend.
pymysql.version_info = (2, 2, 1, "final", 0)
pymysql.install_as_MySQLdb()
