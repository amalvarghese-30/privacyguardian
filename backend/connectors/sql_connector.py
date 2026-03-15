from .base_connector import BaseConnector
from typing import Dict, Any, Optional, List

class SQLConnector(BaseConnector):
    """Mock SQL connector for demonstration"""
    
    async def delete_all(self, location: Dict[str, Any], user_id: str) -> bool:
        print(f"🗑️ Deleting all data for user {user_id} from SQL table {location.get('table')}")
        return True

    async def delete_field(self, location_path: str, value: str, metadata: Optional[Dict] = None) -> bool:
        print(f"🗑️ Deleting field {location_path} with value {value} from SQL")
        return True
        
    async def search_value(self, value: str, metadata: Optional[Dict] = None) -> List[str]:
        print(f"🔍 Searching for {value} in SQL")
        return [f"SQL.users.{field}" for field in ["aadhaar", "pan", "phone"]]