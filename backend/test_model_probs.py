import torch
import timm
import os

model_path = os.path.join(os.path.dirname(__file__), "..", "final_skin_model.pth")
model = timm.create_model("efficientnet_b0", pretrained=False, num_classes=1)
model.load_state_dict(torch.load(model_path, map_location="cpu"))
model.eval()

print("Model loaded successfully.")

with torch.no_grad():
    img1 = torch.zeros((1, 3, 224, 224))
    prob1 = torch.sigmoid(model(img1)).item()
    print(f"Zeros Image Prob: {prob1:.4f}")

    img2 = torch.ones((1, 3, 224, 224))
    prob2 = torch.sigmoid(model(img2)).item()
    print(f"Ones Image Prob: {prob2:.4f}")

    torch.manual_seed(42)
    img3 = torch.rand((1, 3, 224, 224))
    prob3 = torch.sigmoid(model(img3)).item()
    print(f"Random Image (0-1) Prob: {prob3:.4f}")

    mean = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
    std = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)
    img4 = (img3 - mean) / std
    prob4 = torch.sigmoid(model(img4)).item()
    print(f"Normalized Random Prob: {prob4:.4f}")
