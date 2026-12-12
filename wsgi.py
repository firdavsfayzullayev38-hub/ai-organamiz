"""PythonAnywhere (yoki istalgan WSGI hosting) uchun kirish nuqtasi.

PythonAnywhere -> Web -> WSGI configuration file ichida:
    import os, sys
    os.environ["CRM_ENV"] = "production"
    sys.path.insert(0, "/home/<username>/ai-organamiz")
    from wsgi import application
"""
from a2wsgi import ASGIMiddleware

from main import app

application = ASGIMiddleware(app)
