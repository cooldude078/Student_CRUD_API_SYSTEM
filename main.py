from fastapi import FastAPI,HTTPException,Path,Query
from pydantic import BaseModel,Field,EmailStr
from typing import Annotated
import json

app = FastAPI()

@app.get("/")
def greet():
    return{"message":"Hello MotherFather"}

@app.get("/hello")
def hello():
    return{"message":"Welcome To Student CRUD API SYSTEM"}

#Load data
def load_data():
    with open("students.json","r") as file:
       return json.load(file)

#save data 
def save_data(data):
    with open("students.json","w") as file:
     json.dump(data,file,indent=4)

#GET End Point

#Return all Students 
@app.get("/students")
def get_all_students():
    return load_data()

#Return only one particular student

@app.get("/students/{student_id}")
def get_one_student(student_id:str):
    data = load_data()

    if student_id not in data:
        raise HTTPException(
            detail=f"The student_id{student_id}  not found",
            status_code=404
            )
    return data[student_id]


# POST END Point 
# Now let's create a data 


class CreateStudent(BaseModel):
    id   : str = Field(...,description="Id of the Student ",examples=["S001"])
    name : str = Field(...,description="Name of the Student")
    age  : int = Field(...,description="Age of the student")
    course : str = Field(...,description="Name of the Course")
    marks : int = Field(...,description="Marks of the Student")
    email : EmailStr = Field(...,description="Email of the Student")


@app.post("/create",status_code=201)
def create(student :CreateStudent):
    data = load_data()

    if student.id in data:
        raise HTTPException(detail=f"student_id Already exits create a new one ",
                            status_code=400)


    data[student.id] = student.model_dump(exclude=["id"])
    save_data(data)


    return {"Message": "Student Created Successfully",
            "student":student}


"PUT - TO Update data"

class UpdateStudent(BaseModel):
    name   :  str | None  = Field(None,min_length=2,max_length=10)
    age    :  int | None  = Field(None,gt=0,le=100)
    course :  str | None  = Field(None,max_length=50)
    marks  :  int | None  = Field(None,ge=0,le=100)
    email  :  EmailStr | None = None


@app.put("/update/{student_id}")

def update_Student(student:UpdateStudent,
                   student_id:str=Path(...,description="ID of the Student need to update")):

    
    data = load_data()

    if student_id not in data:
        raise HTTPException(
            detail="Student id not found",
            status_code=404
            )

    existing_data = data[student_id]

    update =  student.model_dump(exclude_unset=True)

    for key,value in update.items():
        existing_data[key] = value


    student = CreateStudent(id=student_id,**existing_data)

    data[student_id] = student.model_dump(exclude=["id"])
    save_data(data)

    return {"Message":"Student Update Successfully"}


"Delete End point"

@app.delete("/delete/{student_id}")
def delete(student_id : str=Path(...,description="Id of the student",
                               examples=['S001'])):
    data = load_data()
    if student_id not in data:
        raise HTTPException(detail="Student id is not found",
                            status_code=404)

    del data[student_id]
    save_data(data)

    return {"Message":"Student deleted Successfully"}
    


    
    
   




    

    








