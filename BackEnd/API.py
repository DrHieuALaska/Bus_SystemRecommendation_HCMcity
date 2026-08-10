from flask import request, jsonify, Flask
from flask_cors import CORS
import numpy as np
from typing import Any
from dotenv import load_dotenv
from Bus_Routing_Module import a_star, nearby_stops, make_heuristic, calculate_First_Last_walkingCoords, calculate_transfer_walkingCoords
import graph_cache as graph_cache
load_dotenv()

BUS_ROUTING_AVAILABLE = False

try:
    print("✅ Bus routing modules loaded successfully")
    
    # Load data immediately after import
    print("\n🚌 Loading bus routing data...")
    print("💡 Tip: First load builds graph (~10-30s), subsequent loads use cache (<1s)")
    import time
    start_time = time.time()
    graph_cache.load_all_data()
    load_time = time.time() - start_time
    BUS_ROUTING_AVAILABLE = True
    print(f"✅ Bus routing ready in {load_time:.2f}s!\n")
except ImportError as e:
    print(f"⚠️ Bus routing modules not available: {e}")
except Exception as e:
    print(f"❌ Failed to load bus routing data: {e}")


app = Flask(__name__)
CORS(app)

# Helper function to convert numpy types to Python types
def to_python(obj: Any) -> Any:
    """Recursively convert numpy types → native python types"""
    if isinstance(obj, (np.integer, np.int64, np.int32)):
        return int(obj)
    elif isinstance(obj, (np.floating, np.float64, np.float32)):
        return float(obj)
    elif isinstance(obj, np.ndarray):
        return obj.tolist()
    elif isinstance(obj, dict):
        return {k: to_python(v) for k, v in obj.items()}
    elif isinstance(obj, (list, tuple)):
        return [to_python(v) for v in obj]
    elif hasattr(obj, "__dict__"):
        return to_python(obj.__dict__)
    else:
        return obj

# Constants for bus routing
SPEED_MPS = 7.0
WALK_SPEED = 1.5 # m/s
C_FARE = 5.0
P_TRANSFER_PEN = 10.0 

@app.route('/busroute', methods=['GET'])
def get_bus_route():
    """Calculate bus route between two points"""
    import time
    start_time = time.time()
    
    if not BUS_ROUTING_AVAILABLE:
        return jsonify({"error": "Bus routing module not available"}), 503
    
    try:
        start_lat = float(request.args.get('start_lat'))
        start_lng = float(request.args.get('start_lng'))
        end_lat = float(request.args.get('end_lat'))
        end_lng = float(request.args.get('end_lng'))
        max_walk = float(request.args.get('max_walk', 400))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid parameters"}), 400
    
    start_coord = (start_lat, start_lng)
    end_coord = (end_lat, end_lng)

    print(f"\n{'='*60}")
    print(f"🚌 Bus routing request received")
    print(f"📍 From: {start_coord}")
    print(f"📍 To: {end_coord}")
    print(f"🚶 Max walk: {max_walk}m")
    print(f"{'='*60}")
    
    # Find nearby stops
    print("⏳ Step 1: Finding nearby stops...")
    start_stops = nearby_stops(start_coord, graph_cache.STOPS_DF, max_walk)
    if not start_stops:
        print("❌ No bus stop near start location")
        return jsonify({"error": "No bus stop near start location"}), 404
    print(f"✅ Found {len(start_stops)} start stops")

    dest_stops = nearby_stops(end_coord, graph_cache.STOPS_DF, max_walk)
    if not dest_stops:
        print("❌ No bus stop near destination")
        return jsonify({"error": "No bus stop near destination"}), 404
    print(f"✅ Found {len(dest_stops)} destination stops")

    dest_set = {sid for sid, _ in dest_stops}
    heuristic = make_heuristic(graph_cache.STOPS_DF, end_coord, SPEED_MPS)

    # Run A* algorithm with timeout
    print("⏳ Step 2: Running A* algorithm...")
    print(f"   Graph: {graph_cache.G_BUS.number_of_nodes()} nodes, {graph_cache.G_BUS.number_of_edges()} edges")
    print(f"   Start stops: {len(start_stops)}, Dest stops: {len(dest_stops)}")
    
    t1 = time.time()
    
    try:
        # Run A* with timeout using threading
        import threading
        result = [None]
        error_container = [None]
        
        def run_astar():
            try:
                result[0] = a_star(
                    G=graph_cache.G_BUS,
                    route_info=graph_cache.ROUTE_INFO,
                    stops = graph_cache.STOPS_DF,
                    start_stops=start_stops,
                    dest_stop_set=dest_set,
                    heuristic=heuristic,
                    speed=SPEED_MPS,
                    walk_speed=WALK_SPEED,
                    c=C_FARE,
                    p=P_TRANSFER_PEN
                )
            except Exception as e:
                error_container[0] = str(e)
        
        thread = threading.Thread(target=run_astar)
        thread.daemon = True
        thread.start()
        thread.join(timeout=60)  # 60 second timeout
        
        if thread.is_alive():
            print("❌ A* algorithm timeout (>60s)")
            return jsonify({"error": "Route calculation timeout. Try locations closer together or increase max_walk distance."}), 408
        
        if error_container[0]:
            print(f"❌ A* algorithm error: {error_container[0]}")
            return jsonify({"error": f"Route calculation failed: {error_container[0]}"}), 500
        
        print(f"✅ A* completed in {time.time()-t1:.2f}s")
        
    except Exception as e:
        print(f"❌ A* algorithm failed: {e}")
        return jsonify({"error": f"Route calculation failed: {str(e)}"}), 500

    if not result[0]:
        print("❌ No route found")
        return jsonify({"error": "No route found between these locations"}), 404

    # Draw map with Folium (simplified version - no OSM routing)
    print("⏳ Step 3: Drawing map...")
    t2 = time.time()
    
    walk_to_bus = None
    walk_to_des = None
    try:
        walk_to_bus, walk_to_des = calculate_First_Last_walkingCoords(
            start_coord=start_coord,
            dest_coord=end_coord,
            stops_df=graph_cache.STOPS_DF,
            path=result[0]["coords"]
        )
        print(f"✅ Calculating walking path in {time.time()-t2:.2f}s")
    except Exception as e:
        print(f"❌ Error Calculating walking path map: {e}")
    
    # Read generated map
    print("⏳ Step 4: Reading map file...")


    special_stops_name, special_stops_coords, walk_coords = calculate_transfer_walkingCoords(result[0]["special_stops"]
                                                                                             , graph_cache.STOPS_DF
                                                                                             , result[0]["unique_BusNumbers"]            
                                                                                             , walk_to_bus
                                                                                             , walk_to_des)
    transfers = len(result[0]["unique_BusNumbers"]) - len(walk_coords) + 2
    
    response_data = {
        "fare_vnd": int(result[0]["total_fare"]),
        "best_case_min": int(result[0]["best_min"]),
        "worst_case_min": int(result[0]["worst_min"]),
        "transfers": transfers,
        "specialStopsName": special_stops_name,
        "unique_nameRoutes": result[0]["unique_Routes"],
        "unique_BusNumbers": result[0]["unique_BusNumbers"],
        "walk_coords": walk_coords,
        "BusRoute_coords": special_stops_coords
    }

    total_time = time.time() - start_time
    print(f"✅ Bus route calculated in {total_time:.2f}s")
    
    return jsonify(to_python(response_data))



import os
import requests
import urllib.parse
# ============================
# 🌍 HCM City Boundaries
# ============================
HCM_CENTER = {"lat": 10.8231, "lon": 106.6297}
HCM_BBOX = {
    "minLat": 10.35,   # Biên giới phía Nam
    "maxLat": 11.15,   # Biên giới phía Bắc
    "minLon": 106.35,  # Biên giới phía Tây
    "maxLon": 107.05   # Biên giới phía Đông
}

def is_in_hcm(lat, lon):
    """Kiểm tra tọa độ có nằm trong HCM không"""
    return (HCM_BBOX["minLat"] <= lat <= HCM_BBOX["maxLat"] and 
            HCM_BBOX["minLon"] <= lon <= HCM_BBOX["maxLon"])

TOMTOM_API_KEY = os.getenv("TOMTOM_API_KEY")

# ============================
# 🔍 SEARCH API (TomTom)
# ============================
@app.route("/search", methods=["POST"])
def search_location():
    data = request.json
    address = data.get("address")
    lat = data.get("lat")
    lon = data.get("lon")
    
    if not address:
        return jsonify({"error": "address is required"}), 400
    
    # Nếu có tọa độ → dùng Nearby Search
    if lat and lon:
        url = "https://api.tomtom.com/search/2/nearbySearch/.json"
        params = {
            "key": TOMTOM_API_KEY,
            "lat": lat,
            "lon": lon,
            "radius": 5000,
            "limit": 20
        }
    else:
        encoded = urllib.parse.quote(address)
        url = f"https://api.tomtom.com/search/2/search/{encoded}.json"
        params = {
            "key": TOMTOM_API_KEY,
            "countrySet": "VN",
            "limit": 20,
            "language": "vi-VN",
            "lat": HCM_CENTER["lat"],
            "lon": HCM_CENTER["lon"],
            "radius": 30000
        }
    
    try:
        res = requests.get(url, params=params, timeout=10)
        res.raise_for_status()
    except:
        return jsonify({"error": "TomTom API connection failed"}), 500
    
    results = res.json().get("results", [])
    
    # Lọc chỉ lấy kết quả trong HCM
    filtered_results = []
    for result in results:
        pos = result.get("position", {})
        lat = pos.get("lat")
        lon = pos.get("lon")
        
        if lat and lon and is_in_hcm(lat, lon):
            filtered_results.append(result)
        
        if len(filtered_results) >= 10:
            break
    
    return jsonify(filtered_results)

if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug)

